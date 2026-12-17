"""WCAG contrast audit for the vibrant CSS token palette and approved pairings."""
import json
import re
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
TOKEN_FILE=ROOT/'web/src/vibrant-tokens.css'
PAIR_FILE=ROOT/'web/src/vibrant-pairings.json'
OUT=ROOT/'reports/vibrant/contrast_audit.json'

def luminance(hex_color):
    rgb=[int(hex_color[i:i+2],16)/255 for i in (1,3,5)]
    linear=[v/12.92 if v<=0.04045 else ((v+0.055)/1.055)**2.4 for v in rgb]
    return 0.2126*linear[0]+0.7152*linear[1]+0.0722*linear[2]

def ratio(foreground,background):
    a,b=luminance(foreground),luminance(background)
    return (max(a,b)+0.05)/(min(a,b)+0.05)

def read_tokens():
    source=TOKEN_FILE.read_text()
    return {name:value.lower() for name,value in re.findall(r'(--v-[\w-]+):\s*(#[0-9a-fA-F]{6})\s*;',source)}

def main():
    tokens=read_tokens();spec=json.loads(PAIR_FILE.read_text()); failures=[];approved=[];matrix=[]
    for fg_name,fg in tokens.items():
        for bg_name,bg in tokens.items():
            matrix.append({'foreground':fg_name,'background':bg_name,'ratio':round(ratio(fg,bg),3)})
    for pair in spec['approved']:
        fg,bg=pair['foreground'],pair['background']
        if fg not in tokens or bg not in tokens:raise KeyError(f'Unknown palette token in {pair}')
        minimum=3.0 if pair['role']=='large_or_ui' else 4.5
        measured=ratio(tokens[fg],tokens[bg])
        row={**pair,'foreground_hex':tokens[fg],'background_hex':tokens[bg],
             'ratio':round(measured,3),'minimum':minimum,'pass':measured>=minimum}
        approved.append(row)
        if measured<minimum:failures.append(row)
    rejected=[]
    for pair in spec['rejected']:
        fg,bg=pair['foreground'],pair['background']
        if fg not in tokens or bg not in tokens:raise KeyError(f'Unknown rejected token in {pair}')
        rejected.append({**pair,'foreground_hex':tokens[fg],'background_hex':tokens[bg],
                         'ratio':round(ratio(tokens[fg],tokens[bg]),3)})
    out={'standard':'WCAG 2.x contrast ratios: 4.5:1 normal text; 3:1 large text and UI components',
         'tokens':tokens,'approved_pairings':approved,'rejected_pairings':rejected,
         'full_token_pair_matrix':matrix,'approved_pairings_failed':failures}
    OUT.parent.mkdir(parents=True,exist_ok=True);OUT.write_text(json.dumps(out,indent=2)+'\n')
    print(json.dumps({'tokens':len(tokens),'matrix_pairings':len(matrix),
                      'approved_checked':len(approved),'failures':len(failures),
                      'orange_on_cobalt':round(ratio(tokens['--v-orange'],tokens['--v-cobalt']),3),
                      'orange_on_offwhite':round(ratio(tokens['--v-orange'],tokens['--v-offwhite']),3),
                      'orange_on_paper':round(ratio(tokens['--v-orange'],tokens['--v-paper']),3)},indent=2))
    if failures:raise SystemExit(1)
if __name__=='__main__':main()
