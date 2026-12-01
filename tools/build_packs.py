"""Build private knowledge packs (JSON) from the company books for Base44 import.
Output is NOT committed to git; admins upload it through the app's Knowledge Library page."""
import json, re, sys, hashlib
from pathlib import Path

def chapters_for(text, titles):
    pages = text.split('\f')
    out, cur = [], ("Front matter", 0)
    for pi, page in enumerate(pages):
        m = re.match(r'^\s*Chapter (\d+)\s*$', page.split('\n', 1)[0]) if page.strip() else None
        if not m:
            # chapter opener can be on an empty page followed by "Chapter N"
            first = page.lstrip('\n').split('\n', 1)[0]
            m = re.match(r'^Chapter (\d+)\s*$', first)
        if m:
            n = int(m.group(1)); cur = (f"Chapter {n}: {titles.get(n, '')}".strip(': '), n)
        out.append((pi + 1, cur, page))
    return out

def clean(s):
    s = re.sub(r'(?m)^\s*\d{1,3}\s*$', '', s)               # page numbers
    s = re.sub(r'(?m)^(MILLIONS FROM THE STAGE|Part [A-Za-z]+: [A-Za-z]+)\s*$', '', s)
    s = re.sub(r'-\n(\w)', r'\1', s)
    s = re.sub(r'\s+', ' ', s)
    return s.strip()

def build(path, source_id, title, titles, words=380, overlap=60, skip_until_chapter=1):
    text = Path(path).read_text(errors='ignore')
    pages = chapters_for(text, titles)
    # word stream with (page, chapter) tags
    stream = []
    for pno, (ch, n), page in pages:
        if n < skip_until_chapter and n == 0 and pno < 15:  # skip copyright/TOC pages
            continue
        for w in clean(page).split(' '):
            if w: stream.append((w, pno, ch))
    chunks, i, idx = [], 0, 0
    while i < len(stream):
        seg = stream[i:i + words]
        body = ' '.join(w for w, _, _ in seg)
        chunks.append({
            "chunk_id": f"{source_id}-{idx:04d}",
            "source_id": source_id, "source_title": title, "source_type": "book",
            "section": seg[0][2], "page_start": seg[0][1], "page_end": seg[-1][1],
            "text": body,
            "checksum": hashlib.sha1(body.encode()).hexdigest()[:12],
        })
        idx += 1; i += words - overlap
    return chunks

MFTS_T = {1:"Believing",2:"Frameworks",3:"Storytelling",4:"Targeting",5:"Activating",6:"Choosing",7:"Converting",8:"Building",9:"Commanding",10:"Filling",11:"Executing",12:"Designing",13:"Engaging",14:"Captivating",15:"Pre-Pitching",16:"Pitching",17:"Re-Pitching",18:"Perfecting"}
SYWTC_T = {1:"Developing the Mindset of a Highly-Paid Speaker",2:"Forming the Beliefs Needed to Pitch a Six-Figure Client",3:"Choosing Your Audience",4:"Building a Six-Figure Press Plan",5:"Scoring Clients with Social Media and Owned Media",6:"Pitching to Media Outlets - Earned Media",7:"Understanding the Basics of Sales",8:"Choosing the Services for Your Six-Figure Proposal",9:"Assembling Your Six-Figure Proposal",10:"Setting Up the System to Get You Leads",11:"Handling Sales Calls with Ease",12:"Hosting and Attending Events to Attract Your Ideal Clients",13:"Outlining Your Signature Speech",14:"Delivering an Amazing Speech Virtually",15:"Delivering a Great Customer Experience",16:"Legalities That Every Speaker Should Consider",17:"Building Your Team",18:"Bringing It All Together: Deciding Your Next Steps"}

if __name__ == '__main__':
    src, out = Path(sys.argv[1]), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
    mfts = build(src/'mfts.txt', 'mfts', 'Millions From The Stage', MFTS_T)
    sywtc = build(src/'sywtc.txt', 'sywtc', 'Speak Your Way To Cash', SYWTC_T)
    def pack(name, sources):
        chunks = [c for s in sources for c in s]
        meta = {"pack": name, "format": "sywtc-knowledge-pack/v1", "confidential": True,
                "sources": sorted({(c['source_id'], c['source_title']) for c in chunks}), "chunk_count": len(chunks)}
        (out/f'{name}.json').write_text(json.dumps({"meta": meta, "chunks": chunks}, ensure_ascii=False))
        secs = {}
        for c in chunks: secs.setdefault((c['source_id'], c['section']), 0); secs[(c['source_id'], c['section'])] += 1
        print(name, len(chunks), 'chunks;', len(secs), 'sections')
        for k, v in sorted(secs.items()): print('   ', k, v)
    pack('offer-pricing-books', [sywtc, mfts])
    pack('webinar-books', [mfts])
