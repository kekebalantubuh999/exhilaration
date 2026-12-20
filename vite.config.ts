import { defineConfig } from "vite";
export default defineConfig({
  server: {
    fs: {
      deny: [
        ".env*",
        "**/.git/**",
        "**/assets/**",
        "**/*.sql",
        "**/prd-*.md",
        "**/.taste-skill/**",
      ],
    },
  },
  build: {
    rolldownOptions: {
      onwarn(warning, log) {
        if (
          warning.code === "MODULE_LEVEL_DIRECTIVE" &&
          warning.message.includes("use client") &&
          warning.id?.includes("node_modules")
        )
          return;
        log(warning);
      },
      output: {
        codeSplitting: {
          groups: [
            { name: "supabase", test: /node_modules[\\/]@supabase/ },
            {
              name: "react",
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
            },
          ],
        },
      },
    },
  },
});
