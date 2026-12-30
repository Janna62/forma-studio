globalThis.FormaTrends=(()=>{
 const fonts=['Georgia','Roboto','Arial','Courier New','Times New Roman','Trebuchet MS','Verdana','Helvetica Neue','Palatino']
 const motifs=['star','flower','rays','wave','arch','ribbon','spark','tiles','dots','cross','ring','grid','sun','petals','grain','weave','stripes']
 const layouts=['offset','center','split','bottom']
 const keys=['title','signal','placement','typography','colorNote','colors','fonts','motif','count','angle','layout','sources']
 function valid(d){
   const f=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n
   return !!d&&Object.keys(d).every(k=>['quarter','styles'].includes(k))&&/^20\d\d-Q[1-4]$/.test(d.quarter)&&Array.isArray(d.styles)&&d.styles.length>=2&&d.styles.length<=6&&d.styles.every(s=>
     s&&Object.keys(s).every(k=>keys.includes(k))&&f(s.title,60)&&['signal','placement','typography','colorNote'].every(k=>f(s[k],450))&&
     Array.isArray(s.colors)&&s.colors.length===4&&s.colors.every(c=>typeof c==='string'&&/^[A-Fa-f0-9]{6}$/.test(c))&&
     Array.isArray(s.fonts)&&s.fonts.length===2&&s.fonts.every(font=>fonts.includes(font))&&motifs.includes(s.motif)&&layouts.includes(s.layout)&&Number.isInteger(s.count)&&s.count>=4&&s.count<=32&&Number.isInteger(s.angle)&&Math.abs(s.angle)<=180&&
     Array.isArray(s.sources)&&s.sources.length>=2&&s.sources.length<=5&&s.sources.every(v=>f(v,350)&&/^https:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\//.test(v))&&new Set(s.sources.map(v=>new URL(v).hostname.replace(/^www\./,''))).size>=2)
 }
 return {fonts,motifs,layouts,valid}
})()
