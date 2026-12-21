import tailwind from "@tailwindcss/vite";
export default {
  plugins: [tailwind()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "graph", test: /node_modules\/(@xyflow|d3-)/ },
            { name: "animation", test: /node_modules\/(motion|framer-motion)/ },
            {
              name: "react",
              test: /node_modules\/(react|react-dom|scheduler)\//,
              priority: 10,
            },
          ],
        },
      },
    },
  },
};
