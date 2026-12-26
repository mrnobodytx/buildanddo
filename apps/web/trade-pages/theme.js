// Same choice as the main site: next-themes keeps it under "buildanddo.theme" and starts from the system setting.
try{var t=localStorage.getItem('buildanddo.theme')||'system';if(t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}
