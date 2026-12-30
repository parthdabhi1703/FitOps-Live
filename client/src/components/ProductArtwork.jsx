import { useState } from 'react';

const CATEGORY_ART = {
  protein: '/images/cat-protein.svg',
  supplements: '/images/cat-supplements.svg',
  equipment: '/images/cat-equipment.svg',
  accessories: '/images/cat-accessories.svg',
  wellness: '/images/cat-wellness.svg',
};

export function getFallbackArtwork(category) {
  const key = String(category || '').toLowerCase();
  if (key.includes('protein')) return CATEGORY_ART.protein;
  if (key.includes('supplement')) return CATEGORY_ART.supplements;
  if (key.includes('equip')) return CATEGORY_ART.equipment;
  if (key.includes('wellness') || key.includes('program')) return CATEGORY_ART.wellness;
  if (key.includes('accessor')) return CATEGORY_ART.accessories;
  return CATEGORY_ART.protein;
}

export function ProductArtwork({ product, className = 'h-full w-full object-cover' }) {
  const [failed, setFailed] = useState(false);
  const fallback = getFallbackArtwork(product?.category);
  const useRemote =
    product?.imageUrl &&
    !failed &&
    !product.imageUrl.includes('placehold.co');
  const src = useRemote ? product.imageUrl : fallback;

  return (
    <img
      src={src}
      alt={product?.name || 'FitOps product'}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
