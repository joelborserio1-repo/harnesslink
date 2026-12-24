import { defaultHtmlPreset, setPluginConfig } from '@_sh/strapi-plugin-ckeditor';

// Story editor toolbar: undo and redo first (they were hidden in the overflow
// menu; saved versions are in the Revisions panel), then a "Code" button, so pasting a story's HTML is
// one click (Code → paste → Code again to see it). It's CKEditor's Source
// view, renamed. The rest of the toolbar is the plugin's default HTML preset.
// Must run in the admin's register step (before bootstrap).
// A photo beside text takes half the width, in the editor as on the site
// (web/src/app/globals.css). Photos the writer has resized keep their size.
const BESIDE = ['left', 'right'].map((side) => `.ck.ck-content .image.image-style-align-${side}:not(.image_resized)`).join(',');
const EDITOR_CSS =
  `${BESIDE}{display:block;width:50%;max-width:50%}` +
  '.ck.ck-content .image.image-style-align-left.image_resized,.ck.ck-content .image.image-style-align-right.image_resized{max-width:70%}';

export function configureEditor() {
  const style = document.createElement('style');
  style.textContent = EDITOR_CSS;
  document.head.appendChild(style);

  const base = defaultHtmlPreset.editorConfig as any;
  const rest = (base.toolbar as any[]).filter((i) => !['sourceediting', 'undo', 'redo'].includes(String(i).toLowerCase()));
  setPluginConfig({
    presets: [
      {
        ...defaultHtmlPreset,
        editorConfig: {
          ...base,
          toolbar: { items: ['undo', 'redo', '|', 'sourceEditing', '|', ...rest], shouldNotGroupWhenFull: false },
          // The buttons on a clicked photo, in plain words and in one row.
          image: {
            ...base.image,
            styles: {
              options: [
                'inline', 'side', 'alignCenter', 'alignBlockLeft', 'alignBlockRight',
                { name: 'alignLeft', title: 'Photo on the left, text beside it' },
                { name: 'block', title: 'Photo on its own, text above and below' },
                { name: 'alignRight', title: 'Photo on the right, text beside it' },
              ],
            },
            // The same four sizes as the Photos panel.
            resizeOptions: [
              { name: 'resizeImage:33', value: '33', label: 'Small (a third)' },
              { name: 'resizeImage:50', value: '50', label: 'Medium (half)' },
              { name: 'resizeImage:66', value: '66', label: 'Large (two thirds)' },
              { name: 'resizeImage:original', value: null, label: 'Full width' },
            ],
            toolbar: ['imageStyle:alignLeft', 'imageStyle:block', 'imageStyle:alignRight', '|', 'toggleImageCaption', 'imageTextAlternative', 'linkImage', '|', 'resizeImage'],
          },
          translations: [...(base.translations ?? []), { en: { dictionary: { Source: 'Code' } } }],
        },
      },
    ],
  });
}
