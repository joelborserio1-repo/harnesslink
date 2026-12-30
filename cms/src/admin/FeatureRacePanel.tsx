import { useState } from 'react';
import { Button, Flex, Typography } from '@strapi/design-system';
import { useFetchClient, useNotification } from '@strapi/strapi/admin';
import { useNavigate } from 'react-router-dom';

// On a race calendar entry: start the race report once there is a result, or
// go back to the one already started (src/story-builder.ts, "feature-result").
const STORY = '/content-manager/collection-types/api::article.article';

function Content({ race }: { race: any }) {
  const { post } = useFetchClient();
  const navigate = useNavigate();
  const { toggleNotification } = useNotification();
  const [busy, setBusy] = useState(false);
  const write = async () => {
    setBusy(true);
    try {
      const { data } = await post<{ editor: string }>('/hl-story-builder/stories', { template: 'feature-result', featureId: race.documentId });
      toggleNotification({ type: 'success', message: 'Draft created from the result.' });
      navigate(data.editor);
    } catch (e: any) {
      toggleNotification({ type: 'danger', message: e?.response?.data?.error?.message || 'Could not create the story' });
      setBusy(false);
    }
  };
  return (
    <Flex direction="column" alignItems="stretch" gap={2} width="100%">
      <Typography variant="pi" textColor="neutral600">
        {!race.winner
          ? 'The result goes in about an hour after the race. You can start the story then.'
          : race.storyId
            ? 'A story has been started from this result.'
            : 'Starts a draft with the placings, time, dividends and full finishing order.'}
      </Typography>
      {race.storyId && (
        <Button variant="secondary" fullWidth onClick={() => navigate(`${STORY}/${race.storyId}`)}>
          Open the story
        </Button>
      )}
      {race.winner && !race.storyId && (
        <Button fullWidth onClick={write} loading={busy}>
          Write the result story
        </Button>
      )}
    </Flex>
  );
}

const FeatureRacePanel = ({ model, document }: { model: string; document?: any }) => {
  if (model !== 'api::feature-race.feature-race' || !document?.documentId) return null;
  return { title: 'Race report', content: <Content race={document} /> };
};

export default FeatureRacePanel;
