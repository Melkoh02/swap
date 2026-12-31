import{a as e,i as t,n}from"./worker-g9IXZ-pm.js";import{t as r}from"./text-Vpj5i0qp.js";async function i({file:i,from:c,to:f}){let p=function(e,t){let n=e.replace(/\r\n?/g,`
`);return(t===`ass`?function(e){let t=[],n=!1;return e.split(`
`).flatMap(e=>{if(e.startsWith(`[`)&&(n=/^\[events\]/i.test(e)),n&&/^format:/i.test(e)&&(t=e.slice(7).split(`,`).map(e=>e.trim().toLowerCase())),!n||!/^dialogue:/i.test(e))return[];let r=e.slice(9).split(`,`),i=e=>r[t.indexOf(e)]??``,o=r.slice(t.length-1).join(`,`);return/\\p[1-9]/.test(o)?[]:[{start:a(i(`start`)),end:a(i(`end`)),text:function(e){let t=[];return(e.replace(/\{([^}]*)\}/g,(e,n)=>[...n.matchAll(/\\([ibu])(\d+)(?![\w&])/g)].map(([,e,n])=>{let r=n!==`0`;if(r===t.includes(e))return``;if(r)return t.push(e),`<${e}>`;let i=t.splice(t.indexOf(e)).slice(1);return t.push(...i),[...i].reverse().map(e=>`</${e}>`).join(``)+`</${e}>`+i.map(e=>`<${e}>`).join(``)}).join(``))+t.reverse().map(e=>`</${e}>`).join(``)).replace(/\\N|\\n/g,`
`).replace(/\\h/g,` `)}(o).trim()}]})}(n):t===`lrc`?function(e){let t=-Number(/\[offset:\s*([+-]?\d+)\s*\]/i.exec(e)?.[1]??0)/1e3,n=e.split(`
`).flatMap(e=>{let[,n,r]=/^\s*((?:\[\d+:[\d.:]+\]\s*)+)(.*)$/.exec(e)??[];return n?[...n.matchAll(/\[([\d.:]+)\]/g)].map(([,e])=>({start:Math.max(0,a(e)+t),text:r.replace(/<[\d.:]+>/g,``).trim()})):[]}).sort((e,t)=>e.start-t.start);return n.map((e,t)=>({...e,end:n[t+1]?.start??e.start+5}))}(n):t===`sbv`?o(n):function(e,t){return e.split(/\n[ \t]*\n/).flatMap(e=>{let n=e.trim().split(`
`),r=n.findIndex(e=>e.includes(`-->`)),i=/([\d:.,]+)\s*-->\s*([\d:.,]+)/.exec(n[r]??``);if(!i||r>1)return[];let o=n.slice(r+1).join(`
`).trim();return o=t?s(o.replace(/<(?!\/?[ibu]>)[^>]*>/g,``)):o.replace(/<\/?font[^>]*>/gi,``).replace(/\{\\[^}]*\}/g,``),[{start:a(i[1]),end:a(i[2]),text:o}]})}(n,t===`vtt`)).filter(e=>e.text&&e.end>=e.start).sort((e,t)=>e.start-t.start)}(await r(i),c);if(!p.length)throw new n(`There are no subtitles in this file.`);let m=c===`ass`&&f!==`ass`&&f!==`txt`&&f!==`lrc`&&`Colours, fonts and places on screen are left out`;return{files:[new File([function(e,t){let n=e=>e.replace(/\n\s*\n/g,`
`);if(t===`txt`)return`${e.map(e=>u(e.text)).join(`
`)}
`;if(t===`lrc`)return e.map((t,n)=>{let r=`[${d(t.start)}]${u(t.text).replace(/\n/g,` `)}
`;return e[n+1]&&e[n+1].start-t.end<1?r:`${r}[${d(t.end)}]
`}).join(``);if(t===`srt`)return e.map((e,t)=>`${t+1}
${l(e.start,3,`,`)} --> ${l(e.end,3,`,`)}
${n(e.text)}
`).join(`
`);if(t===`vtt`){let t=e=>n(e).replace(/&/g,`&amp;`).replace(/<(?!\/?[ibu]>)/g,`&lt;`).replace(/-->/g,`--&gt;`);return`WEBVTT

${e.map(e=>`${l(e.start,3,`.`)} --> ${l(e.end,3,`.`)}
${t(e.text)}
`).join(`
`)}`}return`[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,64,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,3,1,2,60,60,50,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${e.map(e=>`Dialogue: 0,${l(e.start,2,`.`,1)},${l(e.end,2,`.`,1)},Default,,0,0,0,,${e.text.replace(/<([ibu])>/gi,(e,t)=>`{\\${t.toLowerCase()}1}`).replace(/<\/([ibu])>/gi,(e,t)=>`{\\${t.toLowerCase()}0}`).replace(/\n/g,`\\N`)}`).join(`
`)}
`}(p,f)],e(i.name,f),{type:t(f).mime})],note:m||void 0}}function a(e){let[t,n=`0`,r=`0`]=e.trim().replace(`,`,`.`).split(`:`).reverse();return r*3600+n*60+ +t}const o=e=>e.split(/\n[ \t]*\n/).flatMap(e=>{let[t,...n]=e.trim().split(`
`),[,r,i]=/^([\d:.]+),([\d:.]+)$/.exec(t.trim())??[];return r?[{start:a(r),end:a(i),text:n.join(`
`).trim()}]:[]}),s=e=>e.replace(/&nbsp;/g,` `).replace(/&lrm;|&rlm;/g,``).replace(/&lt;/g,`<`).replace(/&gt;/g,`>`).replace(/&amp;/g,`&`),c=(e,t=2)=>String(e).padStart(t,`0`);function l(e,t,n,r=2){let i=10**t,a=Math.round(e*i),o=Math.floor(a/i);return`${c(Math.floor(o/3600),r)}:${c(Math.floor(o/60)%60)}:${c(o%60)}${n}${c(a%i,t)}`}const u=e=>e.replace(/<\/?[ibu]>/gi,``),d=e=>{let t=Math.round(e*100);return`${c(Math.floor(t/6e3))}:${c(Math.floor(t/100)%60)}.${c(t%100)}`};export{i as convertSubtitles};