"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import {
  ADD_PRODUCT_AUDIO_SRC,
  ADD_PRODUCT_HREF,
  ADD_PRODUCT_NARRATION,
  addProductLaunchMode,
} from "@/lib/vendor/add-product-starter-lesson";
import s from "./add-product-starter-lesson.module.css";

type Props = {
  currentPath: string;
  currentType: string | null;
  onContinue: () => void;
  onNavigate: (destination: string) => void;
};

export default function AddProductStarterLesson({
  currentPath,
  currentType,
  onContinue,
  onNavigate,
}: Props) {
  const lessonId = useId();
  const leaveId = useId();
  const launchButton = useRef<HTMLButtonElement>(null);
  const stayButton = useRef<HTMLButtonElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);
  const canPlay = !audioFailed;
  const launchMode = addProductLaunchMode(currentPath, currentType);

  useEffect(() => { if (leaving) stayButton.current?.focus(); }, [leaving]);

  function launch() {
    if (launchMode === "resume-here") return onContinue();
    if (launchMode === "confirm") { setLeaving(true); return; }
    onNavigate(ADD_PRODUCT_HREF);
  }

  return (
    <section className={s.lesson} aria-labelledby={lessonId}>
      <div className={s.lead}>
        <div>
          <p className={s.eyebrow}>Start here · First listing</p>
          <h3 id={lessonId}>Add a product</h3>
          <p>Pick one item you sell. Rex will show you how to create the real listing in your store.</p>
        </div>
        <Image className={s.rex} src="/images/home/rex-brand-v2.webp" alt=""
          width={120} height={180} sizes="(max-width: 520px) 70px, 120px" />
      </div>
      <ol className={s.steps}>
        <li><strong>Enter your product details.</strong> Add a name, a clear photo, a price and available stock. Fill in any required fields in the form.</li>
        <li><strong>Save as draft if you’re not ready.</strong> Scroll to the bottom of the form and choose <strong>Save as draft</strong>. To finish later, go to <strong>Creation Zone → Products → Drafts</strong>, then <strong>Edit &amp; manage</strong> on that listing. When it’s ready, choose <strong>Save and publish</strong> there. Don’t start over.</li>
        <li><strong>Check it as a shopper.</strong> After publishing, open the public listing in a private browser window. Check that the item is visible, in stock and can be added to the cart. Don’t place a test order.</li>
      </ol>
      <div className={s.media}>
        {canPlay && <audio className={s.audio} controls preload="none" src={ADD_PRODUCT_AUDIO_SRC}
          aria-label="Listen to Rex explain how to add a product"
          onError={() => setAudioFailed(true)} />}
        {audioFailed && <p role="status">Audio isn’t available right now. You can read the transcript below.</p>}
        <details className={s.transcript} open={canPlay ? undefined : true}>
          <summary>Read Rex’s transcript</summary>
          <p>{ADD_PRODUCT_NARRATION}</p>
        </details>
      </div>
      {!leaving ? (
        <button className={s.primary} type="button" ref={launchButton} onClick={launch}>
          {launchMode === "resume-here" ? "Continue with this product" : "Add a product"}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      ) : (
        <div className={s.confirm} role="group" aria-labelledby={leaveId}>
          <p id={leaveId}>Save any unfinished work before you leave this workspace.</p>
          <div>
            <button className={s.primary} type="button" onClick={() => onNavigate(ADD_PRODUCT_HREF)}>Open product form</button>
            <button className={s.secondary} type="button" ref={stayButton} onClick={() => {
              setLeaving(false);
              requestAnimationFrame(() => launchButton.current?.focus());
            }}>Stay here</button>
          </div>
        </div>
      )}
    </section>
  );
}
