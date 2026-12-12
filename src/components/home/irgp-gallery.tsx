"use client";

import Image from "next/image";
import type { IrgpGalleryItem } from "@/lib/content";

export interface IrgpGalleryProps {
  items: IrgpGalleryItem[];
  onPhotoClick: (index: number) => void;
}

export function IrgpGallery({ items, onPhotoClick }: IrgpGalleryProps) {
  return (
    <div
      role="region"
      aria-label="IRGP Program Photo Gallery"
      className="grid h-full w-full grid-cols-3 gap-2.5 md:min-h-[27rem] md:grid-cols-5 md:grid-rows-3 md:gap-3.5"
    >
      {items.map((item, index) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onPhotoClick(index)}
          aria-label={`Open photo ${index + 1} of ${items.length}: ${item.category}`}
          className={`group relative flex min-w-0 flex-col justify-end overflow-hidden rounded-[16px] bg-[#DCE8E8] text-left shadow-[0_8px_24px_rgba(8,75,90,0.08)] transition-[box-shadow] hover:shadow-[0_12px_30px_rgba(8,75,90,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#086477] ${
            index === 0
              ? "col-span-3 aspect-[16/10] md:row-span-3 md:aspect-auto"
              : "col-span-1 aspect-square md:col-span-2 md:aspect-auto"
          }`}
        >
          <Image
            src={item.src}
            alt={item.alt}
            fill
            sizes={
              index === 0
                ? "(max-width: 767px) 90vw, (max-width: 1279px) 55vw, 36vw"
                : "(max-width: 767px) 30vw, (max-width: 1279px) 22vw, 18vw"
            }
            className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.025] motion-reduce:transform-none"
          />
          <span
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#032931]/85 to-transparent"
            aria-hidden="true"
          />
          <span className="relative z-10 line-clamp-2 w-full px-3 py-3 text-xs font-semibold leading-tight text-white sm:px-4 sm:py-4 sm:text-sm">
            {item.category}
          </span>
        </button>
      ))}
    </div>
  );
}
