import Image from "next/image";

export function CipherLogoBlock() {
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-[44px] w-[44px] shrink-0 md:h-[60px] md:w-[60px]">
        <Image
          src="/assets/brand/CIPHER_Main-Logo_On-Navy.png"
          alt="CIPHER"
          fill
          className="object-contain"
        />
      </div>
    </div>
  );
}
