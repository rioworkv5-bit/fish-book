# بيشيل الضحل الكداب من أطلس الشعاب في خليج السويس (شمال 28.3): المية عكرة، فالقمر بيقرا 6-8 متر في مكان غويط.
# بنشيل بقعة الأطلس لو: مفيهاش ولا خانة أضحل من 6 متر، وشبكة GMRT بتقول 20 متر أو أكتر، ومفيش قياس ليزر (ICESat-2) أقل من 15 متر فيها أو جنبها.
# وكمان أي خانة 6 متر وأكتر فوق 35 متر غويط، بنفس شرط الليزر. الخانة اللي بتتشال بتتكتب 80 (يعني "أعمق من اللي الأطلس بيعرفه") فالتطبيق بياخد من GMRT.
# وقبلها: نقط الليزر الكدابة (ICESat-2) في نفس الخليج: الليزر بيرجع من العكارة فيقول 3 متر في 60. بتتشال لو GMRT 30 متر أو أكتر تحتها وعلى بعد كيلو من كل ناحية،
#   والليزر أقل من نص GMRT، ومفيش جنبها (150 متر) أطلس أضحل من 6 متر.
# التشغيل: python tools/clean-atlas-gulf.py data   (محتاج numpy وscipy وpillow). آمن لو اتشغل مرتين.
import sys,json,struct,os,numpy as np
from PIL import Image
from scipy import ndimage as nd
D=sys.argv[1];I=json.load(open(D+'/atlas/index.json',encoding='utf8'));T=I['tile'];C=I['cell']
la0,la1,lo0,lo1=28.3,30.05,32.25,33.9 # الليزر من 27.9
r0,r1=int((I['y1']-la1)/C)//T,int((I['y1']-la0+.4)/C)//T;c0,c1=int((lo0-I['x0'])/C)//T,int((lo1-I['x0'])/C)//T
A=np.zeros(((r1-r0+1)*T,(c1-c0+1)*T),'uint8')
for r in range(r0,r1+1):
    for c in range(c0,c1+1):
        if f'{r}_{c}' in I['tiles']:
            a=np.array(Image.open(f'{D}/atlas/{r}_{c}.png'));A[(r-r0)*T:(r-r0)*T+a.shape[0],(c-c0)*T:(c-c0)*T+a.shape[1]]=a
B=A.copy();H,W=A.shape;la=I['y1']-(r0*T+np.arange(H)+.5)*C;lo=I['x0']+(c0*T+np.arange(W)+.5)*C
g=np.array(Image.open(D+'/depth-2.png')).astype(int);g=g[...,0]*256+g[...,1];M=json.load(open(D+'/contours.json'))['grid']
gy=np.clip(np.round((M['y1']-la)/M['cell']).astype(int),0,M['h']-1);gx=np.clip(np.round((lo-M['x0'])/M['cell']).astype(int),0,M['w']-1);G=g[np.ix_(gy,gx)]
S=json.load(open(D+'/icesat/index.json',encoding='utf8'));ny,nx=S['perTile'];L=np.zeros((H,W),bool);n=0
gw=lambda y,x:g[min(max(int(round((M['y1']-y)/M['cell'])),0),M['h']-1),min(max(int(round((x-M['x0'])/M['cell'])),0),M['w']-1)]
N6=nd.binary_dilation((A>0)&(A<60),np.ones((3,3)),iterations=3);rm=0
for k in list(S['tiles']):
    keep=bytearray()
    ty,tx=map(int,k.split('_'));b=open(f'{D}/icesat/{k}.bin','rb').read()
    for i in range(len(b)//8):
        gyy,gxx,d,_=struct.unpack_from('<HHHH',b,i*8);y=S['lat0']+(ty*ny+gyy+.5)*S['cellLat'];x=S['lon0']+(tx*nx+gxx+.5)*S['cellLon']
        if not(la0-.4<y<la1 and lo0<x<lo1):keep+=b[i*8:i*8+8];continue
        w=min(gw(y+p,x+q) for p,q in((0,0),(.009,0),(-.009,0),(0,.009),(0,-.009)));r_,c_=int((la[0]-y)/C+.5),int((x-lo[0])/C+.5)
        if w>=30 and d/10<w*.5 and not(0<=r_<H and N6[r_,c_]):rm+=1;continue
        keep+=b[i*8:i*8+8]
        if y<=la0:continue
        n+=1
        if d/10<15:L[int((la[0]-y)/C+.5),int((x-lo[0])/C+.5)]=True
    if len(keep)<len(b):
        S['tiles'][k]=len(keep)//8
        if keep:open(f'{D}/icesat/{k}.bin','wb').write(keep)
        else:del S['tiles'][k];os.remove(f'{D}/icesat/{k}.bin')
if rm:S['cells']-=rm;json.dump(S,open(D+'/icesat/index.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
print('false laser removed',rm);print('laser cells',n,'shallow',int(L.sum()))
L=nd.binary_dilation(L,np.ones((3,3)),iterations=2);box=(la>la0)[:,None]&(lo<lo1)[None,:]
sh=(A>0)&(A<80)&box;l,k=nd.label(sh,np.ones((3,3)));ix=np.arange(1,k+1)
mn=nd.minimum(A,l,ix);md=nd.median(G,l,ix);las=nd.maximum(L,l,ix)
bad=np.zeros(k+1,bool);bad[1:]=(mn>=60)&(md>=20)&(las==0);kill=bad[l]|(sh&(A>=60)&(G>=35)&~L)
print('blobs',k,'removed',int(bad.sum()),'cells',int(kill.sum()),'of',int(sh.sum()));A[kill]=80
for r in range(r0,r1+1):
    for c in range(c0,c1+1):
        s=np.s_[(r-r0)*T:(r-r0+1)*T,(c-c0)*T:(c-c0+1)*T];f=f'{D}/atlas/{r}_{c}.png'
        if (A[s]!=B[s]).any():Image.fromarray(A[s],'L').save(f,optimize=True)
