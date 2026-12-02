import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync,readFileSync,mkdtempSync,rmSync,lstatSync,readlinkSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
const git=(...args)=>execFileSync('git',args,{maxBuffer:128*1024*1024});
const hash=b=>createHash('sha256').update(b).digest('hex');
const out=resolve(process.argv[2]??'dist-cycle2');mkdirSync(out,{recursive:true});
const commit=git('rev-parse','HEAD').toString().trim();
const pkg=JSON.parse(git('show',commit+':package.json').toString());
const rows=git('ls-tree','-r','-z',commit).toString().split('\0').filter(Boolean).map(s=>{const tab=s.indexOf('\t'),[mode,type,blob]=s.slice(0,tab).split(' '),path=s.slice(tab+1);if(type!=='blob'||!['100644','100755','120000'].includes(mode)||path.split('/').includes('..')||path.startsWith('/'))throw Error('Unsupported tracked entry '+path);const bytes=git('cat-file','blob',blob);return {path,mode,bytes:bytes.length,sha256:hash(bytes),lfsPointer:bytes.subarray(0,100).toString().startsWith('version https://git-lfs.github.com/spec/v1\n')};});
const archive='MORPHOS-cycle2-'+commit.slice(0,12)+'.tar.gz',file=join(out,archive);
git('archive','--format=tar.gz','--prefix=MORPHOS/','--output='+file,commit);
const tmp=mkdtempSync(join(tmpdir(),'morphos-archive-'));
try{
 execFileSync('tar',['-xzf',file,'-C',tmp]);
 for(const r of rows){const p=join(tmp,'MORPHOS',r.path),stat=lstatSync(p);const bytes=r.mode==='120000'?Buffer.from(readlinkSync(p)):readFileSync(p);if((r.mode==='120000')!==stat.isSymbolicLink()||bytes.length!==r.bytes||hash(bytes)!==r.sha256)throw Error('Archive mismatch '+r.path);}
}finally{rmSync(tmp,{recursive:true,force:true});}
const manifest={schemaVersion:1,project:'MORPHOS',status:'cycle-II-candidate-not-stable-release',packageVersion:pkg.version,commit,archive:{name:archive,sha256:hash(readFileSync(file))},trackedFiles:rows.length,lfsPointers:rows.filter(r=>r.lfsPointer).length,files:rows};
writeFileSync(join(out,'manifest.sha256.json'),JSON.stringify(manifest,null,2)+'\n');
writeFileSync(join(out,'SHA256SUMS'),manifest.archive.sha256+'  '+archive+'\n');
console.log(JSON.stringify({commit,packageVersion:pkg.version,archive,trackedFiles:rows.length,lfsPointers:manifest.lfsPointers,verified:true,sha256:manifest.archive.sha256}));
