<script setup lang="ts">
import CommonLayout from '@render/layouts/CommonLayout.vue';
</script>

<template>
  <CommonLayout title="common-layout" />
</template>

<style>
html,
body,
#app {
  width: 100%;
  height: 100%;
  margin: 0;
}

body {
  min-width: 560px;
  overflow: hidden;
  background: var(--app-base);
}

#app {
  font-family: Avenir, 'PingFang SC', 'Microsoft YaHei', Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-align: left;
  color: var(--app-text);
}

.logo {
  width: 400px;
  border-radius: 1rem;
  box-shadow:
    0 0 #0000,
    0 25px 50px -12px rgba(0, 0, 0, 0.25);
}
</style>
