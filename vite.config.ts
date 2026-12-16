import tailwind from "@tailwindcss/vite";
export default {
  assetsInclude: ["**/*.dll"],
  plugins: [tailwind()],
  build: { target: "es2022" },
};
