// One process scans one root. Share only directory names and entry kinds
// between the three walks. Never use cached entries to authorize a read.
use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    sync::{Arc, Mutex, OnceLock},
};
enum Entry {
    Missing,
    Large,
    Text(Arc<str>),
}
type Slot = Arc<OnceLock<Entry>>;
type Cache = Mutex<HashMap<PathBuf, Slot>>;
static LISTINGS: OnceLock<Cache> = OnceLock::new();
pub fn list(root: &Path, name: &str) -> Option<Arc<str>> {
    let key = root.join(name);
    let slot = {
        let mut map = LISTINGS.get_or_init(Cache::default).lock().ok()?;
        if let Some(slot) = map.get(&key) {
            Some(slot.clone())
        } else if map.len() < 1024 {
            Some(map.entry(key).or_default().clone())
        } else {
            None
        }
    };
    let Some(slot) = slot else {
        return super::access(root, "list", name).map(Arc::from);
    };
    // Cache missing directories as well. Oversized listings are returned
    // directly on the first read and never retained across walks.
    let mut large = None;
    let listing = slot.get_or_init(|| {
        let Some(text) = super::access(root, "list", name) else {
            return Entry::Missing;
        };
        if text.len() > 8192 {
            large = Some(Arc::from(text));
            return Entry::Large;
        }
        Entry::Text(Arc::from(text))
    });
    match listing {
        Entry::Large => large.or_else(|| super::access(root, "list", name).map(Arc::from)),
        Entry::Missing => None,
        Entry::Text(text) => Some(text.clone()),
    }
}
