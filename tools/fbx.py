import struct, zlib, sys
def parse(path):
    d=open(path,'rb').read()
    assert d[:20]==b'Kaydara FBX Binary  '
    ver=struct.unpack('<I',d[23:27])[0]
    p=27
    wide = ver>=7500
    def node(p):
        if wide:
            end,nprops,plen=struct.unpack('<QQQ',d[p:p+24]); p+=24
        else:
            end,nprops,plen=struct.unpack('<III',d[p:p+12]); p+=12
        nl=d[p]; p+=1
        if end==0: return None,p
        name=d[p:p+nl].decode(); p+=nl
        props=[]
        for _ in range(nprops):
            t=chr(d[p]); p+=1
            if t in 'YCFDLI':
                fmt={'Y':'<h','C':'<?','F':'<f','D':'<d','L':'<q','I':'<i'}[t]
                if t=='S': pass
                sz=struct.calcsize(fmt); props.append(struct.unpack(fmt,d[p:p+sz])[0]); p+=sz
            elif t in 'fdlib':
                n,enc,cl=struct.unpack('<III',d[p:p+12]); p+=12
                raw=d[p:p+cl]; p+=cl
                if enc==1: raw=zlib.decompress(raw)
                c={'f':'f','d':'d','l':'q','i':'i','b':'?'}[t]
                props.append(struct.unpack('<%d%s'%(n,c),raw))
            elif t in 'SR':
                n=struct.unpack('<I',d[p:p+4])[0]; p+=4
                s=d[p:p+n]; p+=n
                props.append(s if t=='R' else s.decode('utf8','replace'))
            else: raise Exception(t)
        kids=[]
        while p<end:
            k,p=node(p)
            if k is None: break
            kids.append(k)
        p=end
        return (name,props,kids),p
    top=[]
    while p<len(d)-100:
        n,p=node(p)
        if n is None: break
        top.append(n)
    return top
if __name__=='__main__':
    t=parse(sys.argv[1])
    for n in t: print(n[0],len(n[2]))
    for n in t:
        if n[0]=='Objects':
            from collections import Counter
            c=Counter(k[0] for k in n[2]); print(c)
            for k in n[2]:
                if k[0]=='Geometry':
                    vs=[x for x in k[2] if x[0]=='Vertices'][0][1][0]
                    print('geom',k[1][1],len(vs)//3)
                if k[0]=='Model': print('model',k[1][1],k[1][2])
