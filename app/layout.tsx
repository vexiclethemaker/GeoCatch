import './globals.css';
export const metadata={title:'GeoCatch',description:'Daily geography guessing game'};
const theme="try{if(localStorage.getItem('geocatch_theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}";
export default function L({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:theme}}/></head><body>{children}</body></html>}
