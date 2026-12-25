import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, pyarrow.parquet as pq, sys, time
B=(-80.75,42.95,-78.55,44.3)
import os
s3=fs.S3FileSystem(anonymous=True,region='us-west-2')
R='overturemaps-us-west-2/release/2026-12-16.0/'
def go(theme,typ,cols,flt=None):
    t=time.time()
    d=ds.dataset(R+f'theme={theme}/type={typ}/',filesystem=s3,format='parquet')
    b=pc.field('bbox')
    f=(pc.field('bbox','xmin')<B[2])&(pc.field('bbox','xmax')>B[0])&(pc.field('bbox','ymin')<B[3])&(pc.field('bbox','ymax')>B[1])
    if flt is not None: f=f&flt
    tb=d.to_table(columns=cols,filter=f)
    pq.write_table(tb,f'/root/data/overture/{typ}.parquet'); print(typ,tb.num_rows,round(time.time()-t),flush=True)
a=sys.argv[1]
if a=='seg': go('transportation','segment',['id','class','subclass','subtype','names','geometry'],pc.field('class').isin(['motorway','trunk','primary','secondary','tertiary','residential']))
if a=='water': go('base','water',['id','class','subtype','names','geometry'])
if a=='infra': go('base','infrastructure',['id','class','subtype','names','geometry'],pc.field('subtype').isin(['airport']))
if a=='place': go('divisions','division',['id','subtype','names','geometry','population'])
if a=='lu': go('base','land_use',['id','class','subtype','names','geometry'],pc.field('subtype').isin(['park','protected','recreation','airport','golf']))
