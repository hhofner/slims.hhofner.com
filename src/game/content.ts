// Content for each "house" in the game world

export interface PageSection {
  heading?: string;
  text: string;
}

export interface PageContent {
  title: string;
  sections: PageSection[];
}

export interface BlogPostData {
  title: string;
  date: string;
  slug: string;
  description: string;
  html: string;
}

export const gameContent: Record<string, PageContent> = {
  about: {
    title: "ABOUT ME",
    sections: [
      {
        text: "Hi! I'm Henry Hofner.",
      },
      {
        text: "I'm a software engineer living in Japan. I love building things for the web, hiking mountains, and exploring small towns.",
      },
      {
        heading: "INTERESTS",
        text: "Programming, hiking, skiing, football (soccer), reading, cooking, and learning Japanese.",
      },
      {
        heading: "CURRENTLY",
        text: "Building cool stuff and writing about it on this blog. Press B to go back outside!",
      },
    ],
  },
};
