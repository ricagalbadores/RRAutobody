import { useState, type ChangeEvent, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Camera,
  CheckCircle2,
  Film,
  ImagePlus,
  Lock,
  Plus,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  createClub,
  createReel,
  createSocialPost,
  DIRECTORY_IMAGE_ASSETS,
  isSafeMediaUrl,
  saveMarketplaceListing,
  saveMyServiceDirectoryProfile,
  saveStorefrontItem,
  updateMyProfile,
  uploadMediaFile,
} from '../lib/platformFirebase';
import {
  CLUB_CATEGORIES,
  MARKETPLACE_CATEGORIES,
  REEL_CATEGORIES,
  SERVICE_MODEL_CATEGORIES,
  SERVICE_PHOTOGRAPHER_CATEGORIES,
  type ListingCondition,
  type MarketplaceCategory,
  type PlatformCommerceConfig,
  type PublicProfile,
  type ServiceDirectoryProfile,
  type StorefrontItem,
  type UserPrivateAccount,
} from '../types/platform';

export type AccountUploadMode =
  | 'portfolio'
  | 'posts'
  | 'reels'
  | 'listings'
  | 'services'
  | 'clubs';

interface AccountUploadModalProps {
  mode: AccountUploadMode;
  user: User;
  myProfile: PublicProfile;
  myPrivateAccount: UserPrivateAccount | null;
  isOwner: boolean;
  platformConfig: PlatformCommerceConfig;
  existingServiceProfile: ServiceDirectoryProfile | null;
  onClose: () => void;
  onSuccess: (targetTab: AccountUploadMode, message: string) => Promise<void>;
}

const MODAL_TITLES: Record<AccountUploadMode, string> = {
  portfolio: 'Add to Portfolio',
  posts: 'Create Post (Photos or Reel)',
  reels: 'Upload Automotive Reel',
  listings: 'Add Marketplace Listing',
  services: 'Add / Update Service Profile',
  clubs: 'Create Automotive Club',
};

export function AccountUploadModal({
  mode,
  user,
  myProfile,
  myPrivateAccount,
  isOwner,
  platformConfig,
  existingServiceProfile,
  onClose,
  onSuccess,
}: AccountUploadModalProps) {
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Portfolio state
  const [pfItemType, setPfItemType] = useState<StorefrontItem['itemType']>('project');
  const [pfTitle, setPfTitle] = useState('');
  const [pfCategory, setPfCategory] = useState('Custom Builds');
  const [pfDesc, setPfDesc] = useState('');
  const [pfPrice, setPfPrice] = useState('0');
  const [pfImages, setPfImages] = useState<string[]>([]);
  const [pfBeforeImg, setPfBeforeImg] = useState('');
  const [pfAfterImg, setPfAfterImg] = useState('');

  // Posts state (supports both Picture/Video Posts and Reels)
  const [postKind, setPostKind] = useState<'post' | 'reel'>('post');
  const [postCaption, setPostCaption] = useState('');
  const [postVehicleTag, setPostVehicleTag] = useState('');
  const [postLocation, setPostLocation] = useState(myProfile.location || myProfile.businessLocation || '');
  const [postHashtags, setPostHashtags] = useState('');
  const [postMediaUrls, setPostMediaUrls] = useState<string[]>([]);
  const [postMediaType, setPostMediaType] = useState<'text' | 'image' | 'video'>('text');

  // Reel state (used both in mode === 'reels' and postKind === 'reel')
  const [reelVideoUrl, setReelVideoUrl] = useState('');
  const [reelCaption, setReelCaption] = useState('');
  const [reelCategory, setReelCategory] = useState<string>(REEL_CATEGORIES[0]);
  const [reelHashtags, setReelHashtags] = useState('');

  // Marketplace Listing state
  const [lstTitle, setLstTitle] = useState('');
  const [lstDesc, setLstDesc] = useState('');
  const [lstCategory, setLstCategory] = useState<MarketplaceCategory>(MARKETPLACE_CATEGORIES[0]);
  const [lstCondition, setLstCondition] = useState<ListingCondition>('New');
  const [lstPrice, setLstPrice] = useState('149');
  const [lstStock, setLstStock] = useState('1');
  const [lstLocation, setLstLocation] = useState(myProfile.location || myProfile.businessLocation || '');
  const [lstImages, setLstImages] = useState<string[]>([]);
  const [lstVideo, setLstVideo] = useState('');

  // Services Directory state
  const [svcRole, setSvcRole] = useState<'model' | 'photographer'>(
    existingServiceProfile?.roleType || 'model',
  );
  const [svcCategories, setSvcCategories] = useState<string[]>(
    existingServiceProfile?.categories || [SERVICE_MODEL_CATEGORIES[0]],
  );
  const [svcBio, setSvcBio] = useState(existingServiceProfile?.bio || myProfile.bio || '');
  const [svcExperience, setSvcExperience] = useState(existingServiceProfile?.experience || '');
  const [svcLocation, setSvcLocation] = useState(
    existingServiceProfile?.location || myProfile.location || myProfile.businessLocation || '',
  );
  const [svcAvailability, setSvcAvailability] = useState<'available' | 'limited' | 'booked'>(
    existingServiceProfile?.availability || 'available',
  );
  const [svcPhotos, setSvcPhotos] = useState<string[]>(existingServiceProfile?.portfolioUrls || []);

  // Club state
  const [clubName, setClubName] = useState('');
  const [clubCategory, setClubCategory] = useState<string>(CLUB_CATEGORIES[0]);
  const [clubLocation, setClubLocation] = useState(myProfile.location || myProfile.businessLocation || '');
  const [clubDescription, setClubDescription] = useState('');
  const [clubLogo, setClubLogo] = useState('');
  const [clubCover, setClubCover] = useState<string>(DIRECTORY_IMAGE_ASSETS.clubRally);
  const [clubIsPrivate, setClubIsPrivate] = useState(false);

  const isSellerAllowed =
    isOwner ||
    !platformConfig.requireSellerApproval ||
    myPrivateAccount?.sellerStatus === 'approved';

  const handleUploadPortfolioMedia = async (
    target: 'gallery' | 'before' | 'after',
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setErr(null);
    try {
      if (target === 'gallery') {
        const next = [...pfImages];
        for (const f of files.slice(0, 10 - next.length)) {
          const res = await uploadMediaFile(f, user);
          if (res.mediaType === 'image') next.push(res.url);
        }
        setPfImages(next);
      } else {
        const res = await uploadMediaFile(files[0], user);
        if (target === 'before') setPfBeforeImg(res.url);
        else setPfAfterImg(res.url);
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleUploadPostMedia = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setErr(null);
    try {
      const next = [...postMediaUrls];
      let nextType: 'text' | 'image' | 'video' = postMediaType;
      for (const f of files.slice(0, 10 - next.length)) {
        const res = await uploadMediaFile(f, user);
        if (res.mediaType === 'video') {
          next.splice(0, next.length, res.url);
          nextType = 'video';
          break;
        }
        next.push(res.url);
        nextType = 'image';
      }
      setPostMediaUrls(next);
      setPostMediaType(nextType);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleUploadReelVideo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      const res = await uploadMediaFile(file, user);
      if (res.mediaType !== 'video') {
        throw new Error('Please choose a short video file (MP4, WebM, MOV).');
      }
      setReelVideoUrl(res.url);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Video upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleUploadListingPhotos = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setErr(null);
    try {
      const next = [...lstImages];
      for (const f of files.slice(0, 6 - next.length)) {
        const res = await uploadMediaFile(f, user);
        if (res.mediaType === 'image') next.push(res.url);
      }
      setLstImages(next);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Photo upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleUploadListingVideo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      const res = await uploadMediaFile(file, user);
      if (res.mediaType !== 'video') throw new Error('Select a video file (MP4, WebM, MOV).');
      setLstVideo(res.url);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Video upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleUploadServicePhotos = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setErr(null);
    try {
      const next = [...svcPhotos];
      for (const f of files.slice(0, 10 - next.length)) {
        const res = await uploadMediaFile(f, user);
        if (res.mediaType === 'image') next.push(res.url);
      }
      setSvcPhotos(next);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleUploadClubAsset = async (target: 'logo' | 'cover', e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      const res = await uploadMediaFile(file, user);
      if (target === 'logo') setClubLogo(res.url);
      else setClubCover(res.url);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      if (mode === 'portfolio') {
        if (pfImages.length === 0 && !pfBeforeImg && !pfAfterImg) {
          throw new Error('Upload at least one project photo or Before/After image.');
        }
        await saveStorefrontItem({
          owner: myProfile,
          itemType: isOwner ? pfItemType : 'project',
          title: pfTitle.trim(),
          description: pfDesc.trim(),
          category: pfCategory.trim() || 'Automotive Portfolio',
          price: isOwner ? Number(pfPrice) || 0 : 0,
          imageUrls: pfImages,
          beforeImageUrl: pfBeforeImg,
          afterImageUrl: pfAfterImg,
          status: 'active',
        });
        await onSuccess('portfolio', 'Portfolio project added to your profile.');
        return;
      }

      if (mode === 'posts') {
        if (postKind === 'reel') {
          if (!reelVideoUrl) {
            throw new Error('Upload a short reel video first.');
          }
          await createReel({
            author: myProfile,
            videoUrl: reelVideoUrl,
            caption: reelCaption.trim(),
            category: reelCategory,
            hashtags: reelHashtags
              .split(/[,\s]+/)
              .map((h) => h.replace(/^#/, '').trim())
              .filter(Boolean),
          });
          await onSuccess('posts', 'Reel uploaded and added to Posts & Reels.');
          return;
        }

        if (!postCaption.trim() && postMediaUrls.length === 0) {
          throw new Error('Add a caption or upload at least one picture or video.');
        }
        await createSocialPost({
          author: myProfile,
          caption: postCaption.trim() || 'Automotive build update',
          mediaUrls: postMediaUrls,
          mediaType: postMediaUrls.length > 0 ? postMediaType : 'text',
          vehicleTag: postVehicleTag.trim(),
          location: postLocation.trim(),
          taggedUsers: [],
          taggedBrands: [],
          hashtags: postHashtags
            .split(/[,\s]+/)
            .map((h) => h.replace(/^#/, '').trim())
            .filter(Boolean),
        });
        await onSuccess('posts', 'Post published to your Posts tab and community feed.');
        return;
      }

      if (mode === 'reels') {
        if (!reelVideoUrl) {
          throw new Error('Upload a video file for your reel.');
        }
        await createReel({
          author: myProfile,
          videoUrl: reelVideoUrl,
          caption: reelCaption.trim(),
          category: reelCategory,
          hashtags: reelHashtags
            .split(/[,\s]+/)
            .map((h) => h.replace(/^#/, '').trim())
            .filter(Boolean),
        });
        await onSuccess('reels', 'Reel uploaded to your Reels and Posts tabs.');
        return;
      }

      if (mode === 'listings') {
        if (!isSellerAllowed) {
          throw new Error('Seller approval is required before publishing listings.');
        }
        if (lstImages.length === 0) {
          throw new Error('Upload at least one photo for your listing.');
        }
        await saveMarketplaceListing({
          seller: myProfile,
          title: lstTitle.trim(),
          description: lstDesc.trim(),
          category: lstCategory,
          condition: lstCondition,
          price: Number(lstPrice),
          stockQty: Number(lstStock) || 1,
          imageUrls: lstImages,
          videoUrl: lstVideo,
          location: lstLocation.trim() || myProfile.businessLocation || 'United States',
          status: 'active',
        });
        await onSuccess('listings', 'Marketplace listing published.');
        return;
      }

      if (mode === 'services') {
        await saveMyServiceDirectoryProfile({
          profile: myProfile,
          existing: existingServiceProfile,
          roleType: svcRole,
          categories: svcCategories,
          bio: svcBio.trim(),
          experience: svcExperience.trim(),
          location: svcLocation.trim(),
          portfolioUrls: svcPhotos,
          availability: svcAvailability,
        });
        await onSuccess('services', 'Service profile & portfolio saved.');
        return;
      }

      if (mode === 'clubs') {
        await createClub({
          president: myProfile,
          name: clubName.trim(),
          logoUrl: clubLogo,
          coverUrl: clubCover,
          description: clubDescription.trim(),
          category: clubCategory,
          location: clubLocation.trim() || 'United States',
          isPrivate: clubIsPrivate,
        });
        await onSuccess('clubs', 'Automotive club created.');
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save.');
    } finally {
      setBusy(false);
    }
  };

  const svcCatOptions =
    svcRole === 'model' ? SERVICE_MODEL_CATEGORIES : SERVICE_PHOTOGRAPHER_CATEGORIES;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#12141a] border border-white/15 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#dc2626]" />
            {MODAL_TITLES[mode]}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/5 text-[#9ca3af] hover:text-white"
            aria-label="Close upload modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {err && (
          <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
            {err}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          {mode === 'portfolio' && (
            <>
              {isOwner && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#9ca3af] mb-1">Item Type (Admin)</label>
                    <select
                      value={pfItemType}
                      onChange={(e) => setPfItemType(e.target.value as StorefrontItem['itemType'])}
                      className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                    >
                      <option value="project">Portfolio Project</option>
                      <option value="product">Storefront Product</option>
                      <option value="service">Storefront Service</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#9ca3af] mb-1">Price ($)</label>
                    <input
                      type="number"
                      min={0}
                      value={pfPrice}
                      onChange={(e) => setPfPrice(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white tabular-nums"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#9ca3af] mb-1">Project Title</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={pfTitle}
                    onChange={(e) => setPfTitle(e.target.value)}
                    placeholder="Candy Red Widebody Respray"
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9ca3af] mb-1">Category</label>
                  <input
                    type="text"
                    required
                    value={pfCategory}
                    onChange={(e) => setPfCategory(e.target.value)}
                    placeholder="Custom Paint / Builds / Photo"
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[#9ca3af] mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  minLength={2}
                  value={pfDesc}
                  onChange={(e) => setPfDesc(e.target.value)}
                  placeholder="Describe the build, bodywork, paint specs, or photoshoot..."
                  className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                />
              </div>

              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 hover:border-[#d4af37] text-xs text-white cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#d4af37]" />
                  {uploading ? 'Uploading...' : `Upload Project Photos (${pfImages.length}/10)`}
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleUploadPortfolioMedia('gallery', e)}
                    className="hidden"
                  />
                </label>

                {pfImages.length > 0 && (
                  <div className="grid grid-cols-4 gap-2">
                    {pfImages.map((url, idx) => (
                      <div key={url} className="relative h-16 rounded-lg overflow-hidden bg-black">
                        {isSafeMediaUrl(url) && (
                          <img src={url} alt="" className="w-full h-full object-cover" />
                        )}
                        <button
                          type="button"
                          onClick={() => setPfImages((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 p-0.5 rounded bg-black/75 text-white"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 text-[11px] text-[#d1d5db] cursor-pointer flex items-center gap-2">
                    <Camera className="w-3.5 h-3.5 text-[#9ca3af]" />
                    {pfBeforeImg ? 'Before Photo Ready' : 'Before Photo (optional)'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleUploadPortfolioMedia('before', e)}
                      className="hidden"
                    />
                  </label>
                  <label className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/10 text-[11px] text-[#d1d5db] cursor-pointer flex items-center gap-2">
                    <Camera className="w-3.5 h-3.5 text-emerald-400" />
                    {pfAfterImg ? 'After Photo Ready' : 'After Photo (optional)'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleUploadPortfolioMedia('after', e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </>
          )}

          {mode === 'posts' && (
            <>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#0a0b0e] border border-white/10">
                <button
                  type="button"
                  onClick={() => setPostKind('post')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 ${
                    postKind === 'post' ? 'bg-[#dc2626] text-white' : 'text-[#9ca3af] hover:text-white'
                  }`}
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Pictures / Media Post
                </button>
                <button
                  type="button"
                  onClick={() => setPostKind('reel')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 ${
                    postKind === 'reel' ? 'bg-[#dc2626] text-white' : 'text-[#9ca3af] hover:text-white'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  Reel Video (Also in Posts)
                </button>
              </div>

              {postKind === 'post' ? (
                <>
                  <textarea
                    rows={3}
                    value={postCaption}
                    onChange={(e) => setPostCaption(e.target.value)}
                    placeholder="Write a caption for your pictures or video..."
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                  />

                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 hover:border-[#dc2626] text-xs text-white cursor-pointer">
                    <ImagePlus className="w-4 h-4 text-[#dc2626]" />
                    {uploading
                      ? 'Uploading...'
                      : `Upload Pictures (up to 10) or Video (${postMediaUrls.length})`}
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                      onChange={(e) => void handleUploadPostMedia(e)}
                      className="hidden"
                    />
                  </label>

                  {postMediaUrls.length > 0 && (
                    <div className="grid grid-cols-4 gap-2">
                      {postMediaUrls.map((url, idx) => (
                        <div key={url} className="relative h-20 rounded-lg overflow-hidden bg-black">
                          {postMediaType === 'video' ? (
                            <video src={url} className="w-full h-full object-cover" />
                          ) : (
                            isSafeMediaUrl(url) && (
                              <img src={url} alt="" className="w-full h-full object-cover" />
                            )
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const next = postMediaUrls.filter((_, i) => i !== idx);
                              setPostMediaUrls(next);
                              if (next.length === 0) setPostMediaType('text');
                            }}
                            className="absolute top-1 right-1 p-0.5 rounded bg-black/80 text-white"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={postVehicleTag}
                      onChange={(e) => setPostVehicleTag(e.target.value)}
                      placeholder="Vehicle (e.g. 2022 Mustang GT)"
                      className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={postLocation}
                      onChange={(e) => setPostLocation(e.target.value)}
                      placeholder="Location"
                      className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={postHashtags}
                      onChange={(e) => setPostHashtags(e.target.value)}
                      placeholder="#candypaint #widebody"
                      className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                    />
                  </div>
                </>
              ) : (
                <>
                  <label className="p-3 rounded-lg bg-[#0a0b0e] border border-dashed border-white/20 flex items-center justify-center gap-2 text-xs text-white cursor-pointer hover:border-[#dc2626]">
                    <Upload className="w-4 h-4 text-[#dc2626]" />
                    {uploading
                      ? 'Uploading Video...'
                      : reelVideoUrl
                        ? 'Reel Video Uploaded — Replace'
                        : 'Select Reel Video (MP4 / WebM / MOV)'}
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      onChange={(e) => void handleUploadReelVideo(e)}
                      className="hidden"
                    />
                  </label>
                  {reelVideoUrl && isSafeMediaUrl(reelVideoUrl) && (
                    <video src={reelVideoUrl} controls className="w-full h-44 rounded-lg bg-black object-cover" />
                  )}
                  <textarea
                    rows={2}
                    required
                    minLength={2}
                    value={reelCaption}
                    onChange={(e) => setReelCaption(e.target.value)}
                    placeholder="Reel caption..."
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={reelCategory}
                      onChange={(e) => setReelCategory(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                    >
                      {REEL_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={reelHashtags}
                      onChange={(e) => setReelHashtags(e.target.value)}
                      placeholder="#autobody #carshow"
                      className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                    />
                  </div>
                </>
              )}
            </>
          )}

          {mode === 'reels' && (
            <>
              <label className="p-3 rounded-lg bg-[#0a0b0e] border border-dashed border-white/20 flex items-center justify-center gap-2 text-xs text-white cursor-pointer hover:border-[#dc2626]">
                <Upload className="w-4 h-4 text-[#dc2626]" />
                {uploading
                  ? 'Uploading Video...'
                  : reelVideoUrl
                    ? 'Reel Video Uploaded — Replace'
                    : 'Upload Vertical / Short Video'}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={(e) => void handleUploadReelVideo(e)}
                  className="hidden"
                />
              </label>
              {reelVideoUrl && isSafeMediaUrl(reelVideoUrl) && (
                <video src={reelVideoUrl} controls className="w-full h-44 rounded-lg bg-black object-cover" />
              )}
              <textarea
                rows={2}
                required
                minLength={2}
                value={reelCaption}
                onChange={(e) => setReelCaption(e.target.value)}
                placeholder="Describe your reel..."
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={reelCategory}
                  onChange={(e) => setReelCategory(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                >
                  {REEL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={reelHashtags}
                  onChange={(e) => setReelHashtags(e.target.value)}
                  placeholder="#carshow #custompaint"
                  className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                />
              </div>
            </>
          )}

          {mode === 'listings' && (
            <>
              {!isSellerAllowed ? (
                <div className="p-4 rounded-xl bg-[#0a0b0e] border border-amber-500/30 space-y-2.5">
                  <p className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                    <Lock className="w-4 h-4" />
                    Seller status: {myPrivateAccount?.sellerStatus || 'none'}
                  </p>
                  <p className="text-xs text-[#9ca3af]">
                    Platform owners currently require seller approval before listing items in Marketplace.
                  </p>
                  {myPrivateAccount?.sellerStatus !== 'pending' && (
                    <button
                      type="button"
                      onClick={() =>
                        void updateMyProfile(user, {}, { sellerStatus: 'pending' }).then(() =>
                          onSuccess('listings', 'Seller approval request sent to admins.'),
                        )
                      }
                      className="px-3.5 py-2 rounded-lg bg-[#dc2626] text-white text-xs font-semibold"
                    >
                      Request Seller Approval
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={lstTitle}
                    onChange={(e) => setLstTitle(e.target.value)}
                    placeholder="Part, wheel set, or custom service title"
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <select
                      value={lstCategory}
                      onChange={(e) => setLstCategory(e.target.value as MarketplaceCategory)}
                      className="px-2.5 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                    >
                      {MARKETPLACE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={lstCondition}
                      onChange={(e) => setLstCondition(e.target.value as ListingCondition)}
                      className="px-2.5 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                    >
                      <option value="New">New</option>
                      <option value="Used">Used</option>
                      <option value="Refurbished">Refurbished</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      required
                      value={lstPrice}
                      onChange={(e) => setLstPrice(e.target.value)}
                      placeholder="Price $"
                      className="px-2.5 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white tabular-nums"
                    />
                    <input
                      type="number"
                      min={1}
                      required
                      value={lstStock}
                      onChange={(e) => setLstStock(e.target.value)}
                      placeholder="Qty"
                      className="px-2.5 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white tabular-nums"
                    />
                  </div>
                  <input
                    type="text"
                    value={lstLocation}
                    onChange={(e) => setLstLocation(e.target.value)}
                    placeholder="City, State"
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                  />
                  <textarea
                    rows={3}
                    required
                    minLength={4}
                    value={lstDesc}
                    onChange={(e) => setLstDesc(e.target.value)}
                    placeholder="Specs, fitment, condition details..."
                    className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                  />
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer">
                      <ImagePlus className="w-4 h-4 text-[#dc2626]" />
                      {uploading ? 'Uploading...' : `Photos (${lstImages.length}/6)`}
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => void handleUploadListingPhotos(e)}
                        className="hidden"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer">
                      <Video className="w-4 h-4 text-[#3b82f6]" />
                      {lstVideo ? 'Video Ready' : 'Optional Video'}
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        onChange={(e) => void handleUploadListingVideo(e)}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {lstImages.length > 0 && (
                    <div className="grid grid-cols-4 gap-2">
                      {lstImages.map((url, idx) => (
                        <div key={url} className="relative h-16 rounded-lg overflow-hidden bg-black">
                          {isSafeMediaUrl(url) && (
                            <img src={url} alt="" className="w-full h-full object-cover" />
                          )}
                          <button
                            type="button"
                            onClick={() => setLstImages((prev) => prev.filter((_, i) => i !== idx))}
                            className="absolute top-1 right-1 p-0.5 rounded bg-black/80 text-white"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {mode === 'services' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={svcRole}
                  onChange={(e) => {
                    const nextRole = e.target.value as 'model' | 'photographer';
                    setSvcRole(nextRole);
                    setSvcCategories([
                      nextRole === 'model'
                        ? SERVICE_MODEL_CATEGORIES[0]
                        : SERVICE_PHOTOGRAPHER_CATEGORIES[0],
                    ]);
                  }}
                  className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                >
                  <option value="model">Car Show / Promo Model</option>
                  <option value="photographer">Automotive Photographer</option>
                </select>
                <select
                  value={svcAvailability}
                  onChange={(e) =>
                    setSvcAvailability(e.target.value as 'available' | 'limited' | 'booked')
                  }
                  className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                >
                  <option value="available">Available</option>
                  <option value="limited">Limited Availability</option>
                  <option value="booked">Booked</option>
                </select>
              </div>

              <div>
                <p className="text-[11px] text-[#9ca3af] mb-1.5">Categories</p>
                <div className="flex flex-wrap gap-1.5">
                  {svcCatOptions.map((cat) => {
                    const active = svcCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          setSvcCategories((prev) =>
                            prev.includes(cat)
                              ? prev.length > 1
                                ? prev.filter((c) => c !== cat)
                                : prev
                              : [...prev, cat],
                          )
                        }
                        className={`px-2.5 py-1 rounded-md text-[11px] border ${
                          active
                            ? 'bg-[#dc2626] border-[#dc2626] text-white'
                            : 'bg-[#0a0b0e] border-white/15 text-[#9ca3af]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={svcLocation}
                  onChange={(e) => setSvcLocation(e.target.value)}
                  placeholder="City, State"
                  className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                />
                <input
                  type="text"
                  value={svcExperience}
                  onChange={(e) => setSvcExperience(e.target.value)}
                  placeholder="Experience (e.g. 4 yrs car shows)"
                  className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                />
              </div>

              <textarea
                rows={2}
                required
                value={svcBio}
                onChange={(e) => setSvcBio(e.target.value)}
                placeholder="Describe your modeling or photography services..."
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
              />

              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer">
                <ImagePlus className="w-4 h-4 text-[#dc2626]" />
                {uploading ? 'Uploading...' : `Upload Service Photos (${svcPhotos.length}/10)`}
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadServicePhotos(e)}
                  className="hidden"
                />
              </label>
              {svcPhotos.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  {svcPhotos.map((url, idx) => (
                    <div key={url} className="relative h-16 rounded-lg overflow-hidden bg-black">
                      {isSafeMediaUrl(url) && (
                        <img src={url} alt="" className="w-full h-full object-cover" />
                      )}
                      <button
                        type="button"
                        onClick={() => setSvcPhotos((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 p-0.5 rounded bg-black/80 text-white"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-[#9ca3af] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#f3d478]" />
                Official hourly booking rates are assigned by R&amp;R AUTOBODY Owner Admin.
              </p>
            </>
          )}

          {mode === 'clubs' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  minLength={2}
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  placeholder="Club Name"
                  className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                />
                <select
                  value={clubCategory}
                  onChange={(e) => setClubCategory(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
                >
                  {CLUB_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                minLength={2}
                value={clubLocation}
                onChange={(e) => setClubLocation(e.target.value)}
                placeholder="City / Region"
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
              />
              <textarea
                rows={3}
                required
                minLength={4}
                value={clubDescription}
                onChange={(e) => setClubDescription(e.target.value)}
                placeholder="Describe your car club, meets, and rules..."
                className="w-full px-3 py-2 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#dc2626]" />
                  {clubLogo ? 'Logo Ready' : 'Upload Club Logo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleUploadClubAsset('logo', e)}
                    className="hidden"
                  />
                </label>
                <label className="p-2.5 rounded-lg bg-[#0a0b0e] border border-white/15 text-xs text-white cursor-pointer flex items-center gap-2">
                  <ImagePlus className="w-4 h-4 text-[#3b82f6]" />
                  {clubCover !== DIRECTORY_IMAGE_ASSETS.clubRally ? 'Cover Ready' : 'Upload Cover Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleUploadClubAsset('cover', e)}
                    className="hidden"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={clubIsPrivate}
                  onChange={(e) => setClubIsPrivate(e.target.checked)}
                  className="accent-[#dc2626]"
                />
                Private Club (require President/VP approval to join)
              </label>
            </>
          )}

          {(mode !== 'listings' || isSellerAllowed) && (
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-white/5 text-xs text-[#d1d5db]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || uploading}
                className="px-5 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-60 text-white text-xs font-bold"
              >
                {busy ? 'Saving...' : 'Publish / Save'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
