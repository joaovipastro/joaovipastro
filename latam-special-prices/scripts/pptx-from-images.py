"""Assemble a 16:9 PowerPoint from the deck's slide images.
Usage: python3 scripts/pptx-from-images.py <deck folder with order.json> <out.pptx>"""
import json, sys, os
from pptx import Presentation
from pptx.util import Emu
d, out = sys.argv[1], sys.argv[2]
order = json.load(open(os.path.join(d, 'order.json')))
prs = Presentation(); prs.slide_width = Emu(12192000); prs.slide_height = Emu(6858000)
prs.core_properties.title = order['title']; prs.core_properties.author = 'AmaWaterways LATAM'
for f in order['slides']:
    s = prs.slides.add_slide(prs.slide_layouts[6])
    s.shapes.add_picture(os.path.join(d, f), 0, 0, prs.slide_width, prs.slide_height)
prs.save(out); print(out, len(order['slides']), 'slides')
