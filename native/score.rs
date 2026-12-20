// Inputs contain only internal weights, evidence counts and policy flags.
fn triple(input: &str) -> Option<[u32; 3]> {
    let mut fields = input.split(',');
    let mut result = [0; 3];
    for x in &mut result {
        *x = fields.next()?.parse().ok()?;
    }
    fields.next().is_none().then_some(result)
}
// Match Number.toFixed for non-negative ratios up to 100. Rust formatting
// uses ties-to-even. Scale the exact mantissa before rounding ties upwards.
fn fixed(x: f64, scale: u128) -> f64 {
    if x == 0.0 {
        return 0.0;
    }
    let bits = x.to_bits();
    let shift = 1075 - (bits >> 52);
    let mantissa = (bits & ((1 << 52) - 1)) | (1 << 52);
    let n = ((mantissa as u128) * scale + (1u128 << (shift - 1))) >> shift;
    n as f64 / scale as f64
}
pub fn group(input: &str) -> Option<String> {
    let [weight, passed, total] = triple(input)?;
    if weight > 100 || passed > total {
        return None;
    }
    if total == 0 {
        return Some("0,0".into());
    }
    let points = weight as f64 * passed as f64 / total as f64;
    let deduction = weight as f64 / total as f64;
    Some(format!("{},{}", fixed(points, 100), fixed(deduction, 1000)))
}
pub fn grade(input: &str) -> Option<String> {
    let (flags, rows) = input.split_once('|')?;
    let cap = match flags {
        "00" => 100,
        "01" => 79,
        "10" | "11" => 49,
        _ => return None,
    };
    let mut weight = 0;
    let mut sum = 0.0;
    for row in rows.split(';') {
        let (w, p) = row.split_once(',')?;
        let w = w.parse::<u32>().ok()?;
        let p = p.parse::<f64>().ok()?;
        if w > 100 || !(0.0..=w as f64).contains(&p) {
            return None;
        }
        weight += w;
        if weight > 100 {
            return None;
        }
        sum += p;
    }
    let raw = (100.0 * sum / if weight == 0 { 100.0 } else { weight as f64 }).round() as u32;
    Some(format!("{weight},{raw},{cap},{}", raw.min(cap)))
}
#[test]
fn check_scores() {
    assert_eq!(group("10,1,80").unwrap(), "0.13,0.125");
    assert_eq!(fixed(1.005, 100), 1.0);
    assert_eq!(group("20,2,3").unwrap(), "13.33,6.667");
    assert_eq!(group("10,0,0").unwrap(), "0,0");
    assert!(group("20,5,4").is_none());
    assert_eq!(grade("01|20,20;15,15;0,0").unwrap(), "35,100,79,79");
    assert_eq!(grade("11|20,20").unwrap(), "20,100,49,49");
    assert_eq!(grade("00|0,0").unwrap(), "0,0,100,0");
    assert!(grade("00|20,NaN").is_none());
}
