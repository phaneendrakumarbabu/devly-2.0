export async function readResume(file: File) {
  if (file.size > 5 * 1024 * 1024) throw new Error('Choose a PDF or text file smaller than 5 MB.');
  if (/\.txt$/i.test(file.name)) {
    const text = (await file.text()).trim();
    if (!text) throw new Error('No text found. Paste your résumé instead.');
    return text.slice(0,30000);
  }
  if (!/\.pdf$/i.test(file.name)) throw new Error('Choose a PDF or TXT file.');
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const task = pdf.getDocument({data: await file.arrayBuffer(), disableFontFace:true, isEvalSupported:false});
  let text = '';
  try {
    const document = await task.promise;
    for (let i=1; i<=Math.min(document.numPages,10); i++) {
      const content = await (await document.getPage(i)).getTextContent();
      text += content.items.map(x => 'str' in x ? x.str : '').join(' ') + '\n';
    }
  } catch {
    throw new Error('Could not read this PDF. Paste the text from an unlocked copy.');
  } finally { await task.destroy(); }
  if (!text.trim()) throw new Error('No selectable text found. Paste the text from your résumé.');
  return text.trim().slice(0,30000);
}
