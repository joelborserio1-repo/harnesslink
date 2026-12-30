import { Box, Button, Typography } from '@strapi/design-system';
import { PhotoSearch } from './PhotoArchive';
import { usePhotoActions } from './PhotosPanel';

// The photo archive on the story page itself, under the story: search every
// photo, open one, make it the lead photo or put it in the story. Put in place
// by ./simple-story; where a photo goes and its size are chosen in the Photos
// panel (./PhotosPanel).

export default function ArchiveInput({ disabled }: { disabled?: boolean }) {
  const { leadFromArchive, insert } = usePhotoActions();
  return (
    <Box width="100%" data-hl-archive>
      <Typography tag="h2" variant="pi" fontWeight="bold">
        Photo archive
      </Typography>
      <Box paddingTop={1}>
        <PhotoSearch
          pageSize={8}
          actions={(p) => (
            <>
              <Button disabled={disabled} onClick={() => leadFromArchive(p)}>Make lead photo</Button>
              <Button
                variant="secondary"
                disabled={disabled}
                onClick={() => insert({ url: p.url, alt: p.alt || p.caption || p.title, caption: p.caption, width: p.width, height: p.height })}
              >
                Insert in story
              </Button>
            </>
          )}
        />
      </Box>
    </Box>
  );
}
