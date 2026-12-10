"use client";

import { useId, useState } from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import {
  ADD_PRODUCT_AUDIO_SRC,
  ADD_PRODUCT_NARRATION,
} from "@/lib/vendor/add-product-starter-lesson";
import s from "./add-product-starter-lesson.module.css";

type Props = { onStartForm: () => void; onOpenDrafts: () => void; };

export default function AddProductStarterLesson({ onStartForm, onOpenDrafts }: Props) {
  const lessonId = useId();
  const [audioFailed, setAudioFailed] = useState(false);
  const canPlay = !audioFailed;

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
        <li><strong>Save as draft if you’re not ready.</strong> Follow the steps here and choose <strong>Save as draft</strong> at the end. Use <strong>Saved drafts</strong> to resume the same listing. When you’re ready to publish, open it in Creation Zone. Don’t start over.</li>
        <li><strong>Check it as a shopper.</strong> After publishing, open the public listing while signed out and check that shoppers can see the price and options. To test the bag, sign in as a shopper and add an in-stock option. Stop before checkout.</li>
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
      <div className={s.guideActions}>
        <button className={s.primary} type="button" onClick={onStartForm}>Add a product <ArrowRight size={17} aria-hidden="true" /></button>
        <button className={s.secondary} type="button" onClick={onOpenDrafts}>Saved drafts</button>
      </div>
    </section>
  );
}
