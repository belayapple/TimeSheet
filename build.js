const fs=require('fs');let h=fs.readFileSync('src.html','utf8');const l=fs.readFileSync('logic.js','utf8');
h=h.replace('/*LOGIC*/',()=>l);fs.writeFileSync('index.html',h);console.log('built',h.length);
