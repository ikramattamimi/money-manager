/** Lebar elemen dalam px, mengikuti perubahan ukuran. Dipakai gambar SVG selebar wadahnya. */
export function useElementWidth(el: Ref<HTMLElement | undefined>, initial = 390) {
  const width = ref(initial);
  let observer: ResizeObserver | undefined;
  watch(
    el,
    (node) => {
      observer?.disconnect();
      if (!node) return;
      width.value = node.offsetWidth || width.value;
      observer = new ResizeObserver(() => {
        if (node.offsetWidth) width.value = node.offsetWidth;
      });
      observer.observe(node);
    },
    { flush: 'post', immediate: true },
  );
  onBeforeUnmount(() => observer?.disconnect());
  return width;
}
