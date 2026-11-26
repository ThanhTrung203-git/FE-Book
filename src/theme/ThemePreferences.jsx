import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Languages, Moon, Sun } from "lucide-react";
import { useLanguage } from "../shared/i18n.jsx";
import { THEME_KEY, persistThemePreference, readThemePreference, resolveTheme } from "./themePreferences.js";

const ThemeContext=createContext(null);
function storage(){
  try{return window.localStorage;}catch{return null;}
}
export function ThemeProvider({children}){
  const [preference,setPreference]=useState(()=>readThemePreference(storage()));
  const [systemDark,setSystemDark]=useState(()=>window.matchMedia?.("(prefers-color-scheme: dark)").matches||false);
  const theme=resolveTheme(preference,systemDark);
  useLayoutEffect(()=>{
    document.documentElement.dataset.theme=theme;
    document.documentElement.style.colorScheme=theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content",theme==="dark"?"#17141e":"#f8f5fc");
  },[theme]);
  useEffect(()=>{
    const media=window.matchMedia?.("(prefers-color-scheme: dark)");
    const changed=event=>setSystemDark(event.matches);
    media?.addEventListener("change",changed);
    const synchronized=event=>{if(event.key===THEME_KEY||event.key===null)setPreference(readThemePreference(storage()));};
    window.addEventListener("storage",synchronized);
    return()=>{media?.removeEventListener("change",changed);window.removeEventListener("storage",synchronized);};
  },[]);
  const value=useMemo(()=>({
    theme,preference,
    setTheme:next=>{
      if(!["light","dark","system"].includes(next))return;
      persistThemePreference(storage(),next);setPreference(next);
    },
  }),[theme,preference]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
export function HeaderDisplayControls(){
  const {theme,setTheme}=useContext(ThemeContext);
  const {language,setLanguage,t}=useLanguage();
  const dark=theme==="dark";
  const label=t(dark?"Chuyển sang giao diện sáng":"Chuyển sang giao diện tối");
  const buttonClass = [
    "grid h-[38px] min-w-[38px] grid-flow-col place-items-center gap-[5px] rounded-[10px] border-solid border-[1px] border-[var(--mp-border)] bg-white px-[8px] py-0 text-[#655a70]",
    "transition-colors duration-[180ms] ease-[ease]",
    "hover:border-[#cdb9e8] hover:bg-[#f5f0fb] hover:text-[var(--mp-purple)]",
    "focus-visible:outline-2 focus-visible:outline-[var(--theme-accent)] focus-visible:outline-offset-2",
    "dark:bg-[#231e2c] dark:text-[#eee6f6] dark:hover:border-[#483d57] dark:hover:bg-[#2a1e38]",
    "[@media(max-width:650px)]:h-[32px]",
    "[@media(max-width:650px)]:min-w-[32px]",
    "[@media(max-width:650px)]:px-[6px]",
    "motion-reduce:transition-none",
  ].join(" ");
  return <div className="flex shrink-0 items-center gap-[6px] [@media(max-width:650px)]:gap-[4px]" aria-label={t("Giao diện và ngôn ngữ")}>
    <button type="button" className={buttonClass} aria-label={label} title={label} aria-pressed={dark}
      onClick={()=>setTheme(dark?"light":"dark")}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button>
    <button type="button" className={buttonClass}
      aria-label={t("Ngôn ngữ") + ": " + (language === "vi" ? "English" : "Tiếng Việt")}
      title={t("Ngôn ngữ") + ": " + (language === "vi" ? "English" : "Tiếng Việt")}
      onClick={()=>setLanguage(language === "vi" ? "en" : "vi")}>
      <Languages size={17}/><span className="text-[10px] font-bold">{language.toUpperCase()}</span>
    </button>
  </div>;
}
