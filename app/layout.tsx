import './globals.css';
import {storageKey} from '@/lib/launch';
import type {Metadata} from 'next';
const title='GeoCue',description='Daily geography guessing game';
export const metadata:Metadata={
  title,description,applicationName:title,
  openGraph:{title,description,siteName:title,type:'website'},
  twitter:{card:'summary',title,description},
  // Use the actual deployment URL when configured; do not hardcode a guessed domain.
  ...(process.env.NEXT_PUBLIC_SITE_URL?{metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL),alternates:{canonical:'/'}}:{})
};
const theme=`try{if(localStorage.getItem(${JSON.stringify(storageKey('theme'))})==='dark')document.documentElement.classList.add('dark')}catch(e){}`;
export default function L({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:theme}}/></head><body>{children}</body></html>}
