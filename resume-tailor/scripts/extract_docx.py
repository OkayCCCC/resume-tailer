import sys
import zipfile
import xml.etree.ElementTree as ET

def extract_docx(path: str) -> str:
    ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    lines = []
    with zipfile.ZipFile(path, 'r') as z:
        if 'word/document.xml' not in z.namelist():
            return ''
        xml_bytes = z.read('word/document.xml')
    root = ET.fromstring(xml_bytes)
    for p in root.findall('.//w:p', ns):
        texts = [t.text for t in p.findall('.//w:t', ns) if t.text]
        line = ''.join(texts).strip()
        if line:
            lines.append(line)
    return '\n'.join(lines)

if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(1)
    sys.stdout.reconfigure(encoding='utf-8')
    print(extract_docx(sys.argv[1]))
