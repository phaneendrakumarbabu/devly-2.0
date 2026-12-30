from pathlib import Path
import zipfile,docx,pymupdf as fitz,re
p=Path('research/phase18/paper')
with fitz.open(p/'Devly-IEEE.pdf') as pdf:
 text=' '.join(page.get_text() for page in pdf)
 print('Pages:',len(pdf),'Links:',sum(len(page.get_links()) for page in pdf))
 assert all(t in text for t in ['11,340','520,192','2,963,392','420','B. Lavanya','Na Nongkhai','References' if 'References' in text else 'REFERENCES'])
 assert not any(t in text for t in ['Layout proof','Generation in progress','TODO','Anonymous Author'])
d=docx.Document(p/'Devly-IEEE.docx')
print('Tables:',len(d.tables),'Figures:',len(d.inline_shapes))
assert len(d.tables)==6 and len(d.inline_shapes)==2
assert len(d.tables[0].rows)==16
assert len([a for a in d.paragraphs if re.match(r'^\[\d+\]',a.text)])==21
with zipfile.ZipFile(p/'Devly-Phase18.zip','w',zipfile.ZIP_DEFLATED) as z:
 for name in ['Devly-IEEE.pdf','Devly-IEEE.docx','Study-comparison.html','Devly-Supplement.zip','Author-review.md','README.md']:
  z.write(p/name,name)
with zipfile.ZipFile(p/'Devly-Phase18.zip') as z:assert z.testzip() is None
