"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ADS_ENABLED, ADCASH_ZONE, ADSTERRA_NATIVE_KEY, ADSTERRA_NATIVE_SRC } from "@/config/edition";
import { getConsent } from "@/lib/ads";

declare global { interface Window { aclib?: { runBanner?: (o: { zoneId: string }) => void } } }

let adcashLib: Promise<void> | null = null;
function loadAdcashLib(): Promise<void> {
  if (typeof window !== "undefined" && window.aclib?.runBanner) return Promise.resolve();
  if (adcashLib) return adcashLib;
  adcashLib = new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.id = "aclib";
    s.type = "text/javascript";
    s.async = true;
    s.src = "https://acscdn.com/script/aclib.js";
    s.onload = () => resolve();
    s.onerror = () => { adcashLib = null; s.remove(); reject(new Error("aclib")); };
    document.head.appendChild(s);
  });
  return adcashLib;
}

/**
 * Publicité d'un réseau partenaire (Adcash 300x250 ou Adsterra native).
 * Chargée uniquement si le visiteur a cliqué sur « Accepter » (consentement « all »).
 * Si le script est bloqué (bloqueur de pub, réseau), rien n'est affiché et aucune erreur n'est levée.
 */
export default function ExtraAd({ network, className = "" }: { network: "adcash" | "adsterra"; className?: string }) {
  const t = useTranslations();
  const box = useRef<HTMLDivElement>(null);
  const [ok, setOk] = useState(false);
  const enabled = ADS_ENABLED && Boolean(network === "adcash" ? ADCASH_ZONE : ADSTERRA_NATIVE_KEY);

  useEffect(() => {
    if (!enabled) return;
    const check = () => setOk(getConsent() === "all");
    check();
    window.addEventListener("j999:consent", check);
    return () => window.removeEventListener("j999:consent", check);
  }, [enabled]);

  useEffect(() => {
    const el = box.current;
    if (!ok || !el) return;
    let cancelled = false;
    if (network === "adcash") {
      loadAdcashLib().then(() => {
        if (cancelled || !window.aclib?.runBanner) return;
        // Le script d'appel doit être un enfant du conteneur : Adcash y affiche la bannière.
        const s = document.createElement("script");
        s.type = "text/javascript";
        s.text = `aclib.runBanner({ zoneId: ${JSON.stringify(ADCASH_ZONE)} });`;
        el.appendChild(s);
      }).catch(() => {});
    } else {
      const s = document.createElement("script");
      s.async = true;
      s.setAttribute("data-cfasync", "false");
      s.setAttribute("fetchpriority", "high");
      s.src = ADSTERRA_NATIVE_SRC;
      const c = document.createElement("div");
      c.id = `container-${ADSTERRA_NATIVE_KEY}`;
      el.append(s, c);
    }
    return () => { cancelled = true; el.replaceChildren(); };
  }, [ok, network]);

  if (!enabled || !ok) return null;
  return (
    <aside className={className} aria-label={t("ad")}>
      <p className="mb-1 text-[10px] uppercase tracking-widest text-muted">{t("ad")}</p>
      <div ref={box} className={`mx-auto flex max-w-full justify-center overflow-hidden ${network === "adcash" ? "min-h-[250px]" : "min-h-[100px]"}`} />
    </aside>
  );
}
