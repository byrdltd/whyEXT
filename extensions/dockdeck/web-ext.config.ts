import { defineWebExtConfig } from 'wxt';

export default defineWebExtConfig({
  binaries: {
    firefox: '/usr/bin/zen-browser',
  },
  startUrls: ['https://www.instagram.com/'],
});
