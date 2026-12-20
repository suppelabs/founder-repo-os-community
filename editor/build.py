"""Build without downloading a packaging tool. Run from the kit root."""
from pathlib import Path
import json,sys,zipfile
meta=json.loads(Path('editor/package.json').read_text())
with zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED) as z:
    for name in ['package.json','extension.js','workspace.js','README.md']:
        z.write('editor/'+name,'extension/'+name)
    for name in ['live','policy','scopes','npm-options']:
        z.write('bin/'+name+'.js','extension/bin/'+name+'.js')
    z.write('LICENSE','extension/LICENSE')
    z.writestr('[Content_Types].xml','''<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="json" ContentType="application/json"/>
<Default Extension="js" ContentType="application/javascript"/>
<Default Extension="md" ContentType="text/markdown"/>
<Default Extension="vsixmanifest" ContentType="text/xml"/>
<Override PartName="/extension/LICENSE" ContentType="text/plain"/></Types>''')
    z.writestr('extension.vsixmanifest',f'''<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
<Metadata><Identity Language="en-US" Id="{meta['name']}" Version="{meta['version']}" Publisher="{meta['publisher']}"/>
<DisplayName>{meta['displayName']}</DisplayName><Description xml:space="preserve">{meta['description']}</Description>
<Properties><Property Id="Microsoft.VisualStudio.Code.Engine" Value="{meta['engines']['vscode']}"/></Properties>
</Metadata><Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation>
<Dependencies/><Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/></Assets></PackageManifest>''')
