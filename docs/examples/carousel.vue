<script setup lang="ts">
import { ref } from 'vue'
import { TCarousel, type TCarouselSlide } from 'tabler-vue'

const slide = ref(0)
const cityImage =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 320"%3E%3Cpath fill="%23182038" d="M0 0h640v320H0z"/%3E%3Cpath fill="%23475475" d="M60 320V100h120v220zm180 0V60h100v260zm160 0V140h160v180z"/%3E%3C/svg%3E'
const slides: TCarouselSlide[] = [
  {
    src: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 320"%3E%3Cpath fill="%231e3a5f" d="M0 0h640v320H0z"/%3E%3Cpath fill="%233879a8" d="M0 180h640v140H0z"/%3E%3Ccircle cx="450" cy="90" r="40" fill="%23f9c74f"/%3E%3C/svg%3E',
    alt: 'A lake at dawn',
    title: 'Dawn',
    caption: 'The first light on the water',
  },
  {
    src: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 320"%3E%3Cpath fill="%2323432c" d="M0 0h640v320H0z"/%3E%3Cpath fill="%234a7c59" d="M0 240 180 60 400 320H0z"/%3E%3Cpath fill="%236a994e" d="m240 320 240-240 160 240z"/%3E%3C/svg%3E',
    alt: 'Green hills',
  },
  { src: cityImage, alt: 'A city at night', thumbnail: cityImage },
]
</script>

<template>
  <TCarousel v-model="slide" :slides="slides" label="Trip photos" indicators="thumb" />
</template>
