// Lets unit tests import modules that `require()` images, audio and video.
// Metro turns these into asset ids in the app; under Node they become plain strings.
for (const ext of ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.wav', '.mp3', '.mp4']) {
  require.extensions[ext] = (module, filename) => {
    module.exports = filename;
  };
}
