import type { PostVideo } from "@/lib/api";

interface PostVideosProps {
  videos: PostVideo[];
  postTitle: string;
}

/** Videos of an article. Nothing but the poster is downloaded before the reader presses play. */
export const PostVideos = ({ videos, postTitle }: PostVideosProps) => {
  if (videos.length === 0) return null;

  return (
    <section aria-labelledby="post-videos-title" className="mt-12 print:hidden">
      <h2 id="post-videos-title" className="mb-5 text-2xl font-black tracking-tight sm:text-3xl">
        {videos.length === 1 ? "Видео" : "Видеа"}
      </h2>
      <div className="space-y-6">
        {videos.map((video, index) => (
          <figure key={video.id}>
            <video
              controls
              playsInline
              preload={video.poster_url ? "none" : "metadata"}
              src={video.video_url}
              poster={video.poster_url ?? undefined}
              width={video.width || undefined}
              height={video.height || undefined}
              aria-label={video.title || `Видео ${index + 1} към „${postTitle}“`}
              className="mx-auto h-auto max-h-[75vh] w-full rounded-2xl border border-border/60 bg-black object-contain shadow-sm"
            >
              <a href={video.video_url}>Изтеглете видеото</a>
            </video>
            {video.title && <figcaption className="mt-2 text-sm text-muted-foreground">{video.title}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  );
};
