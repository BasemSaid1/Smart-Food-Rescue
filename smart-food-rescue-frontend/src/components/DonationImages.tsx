import { assetUrl } from "../lib/api";

// معرض صور التبرع، مابيظهرش لو مفيش صور
export const DonationImages = ({ images }: { images?: string[] }) => {
  if (!images || images.length === 0) return null;

  return (
    <div className="mt-4 flex flex-wrap gap-3">
      {images.map((path) => (
        <a
          key={path}
          href={assetUrl(path)}
          target="_blank"
          rel="noreferrer"
          className="block overflow-hidden rounded-lg border border-slate-200"
        >
          <img
            src={assetUrl(path)}
            alt="Donation"
            loading="lazy"
            className="h-32 w-32 object-cover"
          />
        </a>
      ))}
    </div>
  );
};
