import{n as e,r as t,t as n}from"./worker-CSqwyLrF.js";import{t as r}from"./text-Vpj5i0qp.js";async function i({file:i,from:s,to:l}){let u=function(e,t){let n=e.replace(/\r\n?/g,`
`);return(t===`ass`?function(e){let t=[],n=!1;return e.split(`
`).flatMap(e=>{if(e.startsWith(`[`)&&(n=/^\[events\]/i.test(e)),n&&/^format:/i.test(e)&&(t=e.slice(7).split(`,`).map(e=>e.trim().toLowerCase())),!n||!/^dialogue:/i.test(e))return[];let r=e.slice(9).split(`,`),i=e=>r[t.indexOf(e)]??``,o=r.slice(t.length-1).join(`,`);return/\\p[1-9]/.test(o)?[]:[{start:a(i(`start`)),end:a(i(`end`)),text:function(e){let t=[];return(e.replace(/\{([^}]*)\}/g,(e,n)=>[...n.matchAll(/\\([ibu])(\d+)(?![\w&])/g)].map(([,e,n])=>{let r=n!==`0`;if(r===t.includes(e))return``;if(r)return t.push(e),`<${e}>`;let i=t.splice(t.indexOf(e)).slice(1);return t.push(...i),[...i].reverse().map(e=>`</${e}>`).join(``)+`</${e}>`+i.map(e=>`<${e}>`).join(``)}).join(``))+t.reverse().map(e=>`</${e}>`).join(``)).replace(/\\N|\\n/g,`
`).replace(/\\h/g,` `)}(o).trim()}]})}(n):function(e,t){return e.split(/\n[ \t]*\n/).flatMap(e=>{let n=e.trim().split(`
`),r=n.findIndex(e=>e.includes(`-->`)),i=/([\d:.,]+)\s*-->\s*([\d:.,]+)/.exec(n[r]??``);if(!i||r>1)return[];let s=n.slice(r+1).join(`
`).trim();return s=t?o(s.replace(/<(?!\/?[ibu]>)[^>]*>/g,``)):s.replace(/<\/?font[^>]*>/gi,``).replace(/\{\\[^}]*\}/g,``),[{start:a(i[1]),end:a(i[2]),text:s}]})}(n,t===`vtt`)).filter(e=>e.text&&e.end>=e.start).sort((e,t)=>e.start-t.start)}(await r(i),s);if(!u.length)throw new n(`There are no subtitles in this file.`);let d=s===`ass`&&l!==`ass`&&`Colours, fonts and places on screen are left out`;return{files:[new File([function(e,t){let n=e=>e.replace(/\n\s*\n/g,`
`);if(t===`srt`)return e.map((e,t)=>`${t+1}
${c(e.start,3,`,`)} --> ${c(e.end,3,`,`)}
${n(e.text)}
`).join(`
`);if(t===`vtt`){let t=e=>n(e).replace(/&/g,`&amp;`).replace(/<(?!\/?[ibu]>)/g,`&lt;`).replace(/-->/g,`--&gt;`);return`WEBVTT

${e.map(e=>`${c(e.start,3,`.`)} --> ${c(e.end,3,`.`)}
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
${e.map(e=>`Dialogue: 0,${c(e.start,2,`.`,1)},${c(e.end,2,`.`,1)},Default,,0,0,0,,${e.text.replace(/<([ibu])>/gi,(e,t)=>`{\\${t.toLowerCase()}1}`).replace(/<\/([ibu])>/gi,(e,t)=>`{\\${t.toLowerCase()}0}`).replace(/\n/g,`\\N`)}`).join(`
`)}
`}(u,l)],t(i.name,l),{type:e(l).mime})],note:d||void 0}}function a(e){let[t,n=`0`,r=`0`]=e.trim().replace(`,`,`.`).split(`:`).reverse();return r*3600+n*60+ +t}const o=e=>e.replace(/&nbsp;/g,` `).replace(/&lrm;|&rlm;/g,``).replace(/&lt;/g,`<`).replace(/&gt;/g,`>`).replace(/&amp;/g,`&`),s=(e,t=2)=>String(e).padStart(t,`0`);function c(e,t,n,r=2){let i=10**t,a=Math.round(e*i),o=Math.floor(a/i);return`${s(Math.floor(o/3600),r)}:${s(Math.floor(o/60)%60)}:${s(o%60)}${n}${s(a%i,t)}`}export{i as convertSubtitles};