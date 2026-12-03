import type { CollectionConfig } from 'payload'

import { allow, hiddenUnless } from '../access'

const nobody = () => false

export const WpImages: CollectionConfig = {
  slug: 'wp-images',
  labels: { singular: 'WordPress image', plural: 'WordPress Images' },
  admin: {
    hidden: hiddenUnless('media'),
    group: 'Content',
    description: 'Images from the WordPress media library, filled by the WordPress import. Pick them in image and gallery fields',
    useAsTitle: 'title',
    defaultColumns: ['title', 'url', 'alt', 'width', 'height'],
    listSearchableFields: ['title', 'url', 'alt'],
  },
  access: { read: allow('media').read, create: nobody, update: nobody, delete: nobody },
  fields: [
    { name: 'wpId', type: 'number', required: true, unique: true, index: true, admin: { readOnly: true } },
    { name: 'title', type: 'text', admin: { readOnly: true } },
    { name: 'url', type: 'text', required: true, admin: { readOnly: true } },
    { name: 'alt', type: 'text', admin: { readOnly: true } },
    { name: 'caption', type: 'text', admin: { readOnly: true } },
    { name: 'width', type: 'number', admin: { readOnly: true } },
    { name: 'height', type: 'number', admin: { readOnly: true } },
    { name: 'sizes', type: 'json', admin: { readOnly: true } },
  ],
}
