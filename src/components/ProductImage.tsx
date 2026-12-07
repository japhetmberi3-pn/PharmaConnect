import { Pill } from "lucide-react";

/** Photo du produit, ou pictogramme si la pharmacie n'en a pas choisi. */
export function ProductImage({ src, alt, className = "size-14 rounded-xl" }: { src?: string | null; alt: string; className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden bg-brand-soft/60 text-brand ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL fournie par l'API (stockage Laravel)
        <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <Pill className="h-2/5 w-2/5" strokeWidth={1.6} aria-hidden="true" />
      )}
    </span>
  );
}

/** Photo de profil, ou initiale. */
export function UserAvatar({ user, className = "size-10 text-sm" }: { user: { name: string; profile_photo_url?: string | null }; className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand font-semibold text-lime uppercase ${className}`}>
      {user.profile_photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL fournie par l'API (stockage Laravel)
        <img src={user.profile_photo_url} alt="" className="h-full w-full object-cover" />
      ) : (
        user.name.slice(0, 1)
      )}
    </span>
  );
}
