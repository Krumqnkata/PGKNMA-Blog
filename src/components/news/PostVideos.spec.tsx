import { render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { describe, expect, it } from "vitest";

import { PostVideos } from "@/components/news/PostVideos";
import type { PostVideo } from "@/lib/api";

const video = (extra: Partial<PostVideo> = {}): PostVideo => ({
  id: 1, title: "", video_url: "/files/post-videos/1/a.mp4", poster_url: "/files/post-videos/1/a.jpg",
  duration: 65, width: 1280, height: 720, ...extra,
});

describe("PostVideos", () => {
  it("shows nothing for an article without videos", () => {
    const { container } = render(<PostVideos videos={[]} postTitle="Концерт" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("does not download the video before it is played", async () => {
    const { container } = render(<PostVideos videos={[video({ title: "Хорът" })]} postTitle="Концерт" />);
    const player = screen.getByLabelText("Хорът");
    expect(player).toHaveAttribute("preload", "none");
    expect(player).toHaveAttribute("poster", "/files/post-videos/1/a.jpg");
    expect(player).toHaveAttribute("controls");
    expect(screen.getByRole("heading", { name: "Видео" })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it("names videos without a title after the article", () => {
    render(<PostVideos videos={[video(), video({ id: 2, poster_url: null })]} postTitle="Концерт" />);
    expect(screen.getByLabelText("Видео 2 към „Концерт“")).toHaveAttribute("preload", "metadata");
    expect(screen.getByRole("heading", { name: "Видеа" })).toBeInTheDocument();
  });
});
