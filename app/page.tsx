'use client';
import {storageKey} from '@/lib/launch';
import {useEffect,useState} from 'react';
import Game from '@/components/Game';
import Backdrop,{Season} from '@/components/Backdrop';
export default function Page(){
const [season,setSeason]=useState<Season>('winter');const [dark,setDark]=useState(false);const [ready,setReady]=useState(false);
useEffect(()=>{const m=new Date().getMonth();setSeason((localStorage.getItem(storageKey('season')) as Season)||(m===11||m<2?'winter':m<5?'spring':m<8?'summer':'autumn'));setDark(localStorage.getItem(storageKey('theme'))==='dark');setReady(true)},[]);
useEffect(()=>{if(ready)document.documentElement.classList.toggle('dark',dark)},[dark,ready]);
return <>{ready&&<Backdrop season={season} dark={dark}/>}<Game season={season} setSeason={setSeason} dark={dark} setDark={setDark}/></>}
