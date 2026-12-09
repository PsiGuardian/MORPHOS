// Shared exact arithmetic from ADMISSIO / TRANSMISSIO. No geometry or physical state.
import {requireThat as check} from "../core/validation.js";
const abs=x=>x<0n?-x:x,gcd=(a,b)=>{a=abs(a);b=abs(b);while(b)[a,b]=[b,a%b];return a;};
function rational(n,d=1n){check(d!==0n,'zero denominator');if(d<0n){n=-n;d=-d;}const g=gcd(n,d);return {n:n/g,d:d/g};}
const plus=(a,b)=>rational(a.n*b.d+b.n*a.d,a.d*b.d),minus=(a,b)=>plus(a,{n:-b.n,d:b.d}),times=(a,b)=>rational(a.n*b.n,a.d*b.d);
const buffer=new DataView(new ArrayBuffer(8));
function binary(x){check(typeof x==='number'&&Number.isFinite(x),'finite coordinate required');if(x===0)return rational(0n);buffer.setFloat64(0,x);const bits=buffer.getBigUint64(0),exp=Number((bits>>52n)&2047n),n=((bits&((1n<<52n)-1n))+(exp?1n<<52n:0n))*(bits>>63n?-1n:1n),e=(exp||1)-1075;return e>=0?rational(n<<BigInt(e)):rational(n,1n<<BigInt(-e));}
function binaryRound(q,bits){const label='Float'+bits,limit=bits===32?127:1023,fraction=bits===32?23:52,minimum=bits===32?-149:-1074;if(q.n===0n)return 0;const n=abs(q.n),d=q.d;let e=n.toString(2).length-d.toString(2).length;if((e>=0?n<d<<BigInt(e):n<<BigInt(-e)<d))e--;check(e<=limit,label+' overflow');const step=Math.max(minimum,e-fraction),a=step<0?n<<BigInt(-step):n,b=step>0?d<<BigInt(step):d;let m=a/b;const rem=a%b;if(2n*rem>b||2n*rem===b&&m%2n!==0n)m++;const x=Number(m)*2**step*(q.n<0n?-1:1);const rounded=bits===32?Math.fround(x):x;check(Number.isFinite(rounded),label+' overflow');return rounded;}
const compareRational=(a,b)=>{const d=a.n*b.d-b.n*a.d;return d<0n?-1:d>0n?1:0;};
export {abs,gcd,rational,plus,minus,times,binary,binaryRound,compareRational};

// Shared vector operations on canonical rational coordinates (no metric policy).
export const vectorMinus=(a,b)=>a.map((x,i)=>minus(x,b[i]));
export const vectorDot=(a,b)=>a.reduce((s,x,i)=>plus(s,times(x,b[i])),rational(0n));
export const vectorCross3=(a,b)=>[minus(times(a[1],b[2]),times(a[2],b[1])),minus(times(a[2],b[0]),times(a[0],b[2])),minus(times(a[0],b[1]),times(a[1],b[0]))];
