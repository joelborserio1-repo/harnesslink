import type { StrapiApp } from '@strapi/strapi/admin';
import { ChartPie, Clock, TrendUp, Lightning, Discuss, Feather, Monitor, PresentationChart, Calendar, Images, Plus, Search, Shield } from '@strapi/icons';
import { lightTheme } from '@strapi/design-system';
import mark from './extensions/hl-mark.svg';
import RevisionsPanel from './RevisionsPanel';
import SocialPanel from './SocialPanel';
import AdPerformancePanel from './AdPerformancePanel';
import ListingPerformancePanel from './ListingPerformancePanel';
import PhotosPanel from './PhotosPanel';
import LeadPhotoPanel from './LeadPhotoPanel';
import AdSizePanel from './AdSizePanel';
import ReadersPanel from './ReadersPanel';
import RaceAnalysisPanel from './RaceAnalysisPanel';
import NeededPanel from './NeededPanel';
import FeatureRacePanel from './FeatureRacePanel';
import { setupSimpleStory, simpleLayout } from './simple-story';
import { configureEditor } from './ckeditor';

// Harnesslink newsroom dashboard on the CMS home screen (widgets in ./widgets, data from
// src/dashboard.ts). Traffic, social, advertising and site checks are for admins and editors;
// newsroom and racing are for everyone, guest authors included.
const EDITORS = ['strapi-super-admin', 'strapi-editor'];
const widgets = () => import('./widgets');

// Harnesslink look: light for everyone (the dark slot gets the same light theme, so a computer in
// dark mode still sees light), with the site's navy as the primary colour.
const harnesslink = {
  ...lightTheme,
  colors: {
    ...lightTheme.colors,
    primary100: '#EEF2FA',
    primary200: '#C9D4EC',
    primary500: '#3D5A9E',
    primary600: '#00205E',
    primary700: '#001645',
    buttonPrimary500: '#1A3A7A',
    buttonPrimary600: '#00205E',
  },
};

export default {
  config: {
    locales: [],
    theme: { light: harnesslink, dark: harnesslink },
    auth: { logo: mark },
    menu: { logo: mark },
    tutorials: false,
    notifications: { releases: false },
    translations: {
      en: {
        'app.components.LeftMenu.navbrand.title': 'Harnesslink',
        'app.components.LeftMenu.navbrand.workplace': 'Newsroom',
        'content-manager.relation.add': 'Type a name and choose',
        'content-manager.relation.create': 'Add a new one',
        'Auth.form.welcome.title': 'Harnesslink newsroom',
        'Auth.form.welcome.subtitle': 'Sign in to your account',
      },
    },
  },
  register(app: StrapiApp) {
    // The story page's own tag and video boxes (put in place by ./simple-story).
    app.customFields.register([
      {
        name: 'hl-tags', type: 'json', icon: Feather,
        intlLabel: { id: 'hl.tags.label', defaultMessage: 'Tags (story page)' },
        intlDescription: { id: 'hl.tags.description', defaultMessage: 'Used by the story page' },
        components: { Input: async () => import('./TagsInput') },
      },
      {
        name: 'hl-video', type: 'json', icon: Monitor,
        intlLabel: { id: 'hl.video.label', defaultMessage: 'Video (story page)' },
        intlDescription: { id: 'hl.video.description', defaultMessage: 'Used by the story page' },
        components: { Input: async () => import('./VideoInput') },
      },
      {
        name: 'hl-archive', type: 'json', icon: Images,
        intlLabel: { id: 'hl.archive.label', defaultMessage: 'Photo archive (story page)' },
        intlDescription: { id: 'hl.archive.description', defaultMessage: 'Used by the story page' },
        components: { Input: async () => import('./ArchiveInput') },
      },
    ] as never);
    // Story editor: "Code" button first in the toolbar (./ckeditor).
    configureEditor();
    // "New story" at the top of the left menu opens the Story Builder: choose a
    // template, the race, check the data (./StoryBuilder, src/story-builder.ts).
    app.addMenuLink({
      to: 'new-story',
      icon: Plus,
      intlLabel: { id: 'hl.newstory.menu', defaultMessage: 'New story' },
      Component: () => import('./StoryBuilder'),
      permissions: [{ action: 'plugin::content-manager.explorer.create', subject: 'api::article.article' }],
      position: 0,
    });
    // Any story, drafts included, by headline, writer or link; one click to edit
    // (./FindStory, src/story-search.ts).
    app.addMenuLink({
      to: 'find-story',
      icon: Search,
      intlLabel: { id: 'hl.findstory.menu', defaultMessage: 'Find a story' },
      Component: () => import('./FindStory'),
      permissions: [{ action: 'plugin::content-manager.explorer.read', subject: 'api::article.article' }],
      position: 1,
    });
    // Every photo from the old site, searchable (src/photos.ts).
    app.addMenuLink({
      to: 'photo-archive',
      icon: Images,
      intlLabel: { id: 'hl.photos.menu', defaultMessage: 'Photo archive' },
      Component: () => import('./PhotoArchive'),
      permissions: [],
      position: 3,
    });
    // Harness Analyst form guides: meetings from the racing API (TAB), tips and speed maps (src/race-analysis.ts).
    app.addMenuLink({
      to: 'race-analysis',
      icon: Lightning,
      intlLabel: { id: 'hl.analysis.menu', defaultMessage: 'Race analysis' },
      Component: () => import('./RaceAnalysisEditor'),
      permissions: [{ action: 'plugin::content-manager.explorer.update', subject: 'api::article.article' }],
      position: 4,
    });
    // Readers by source, most read, better/worse than usual (src/story-stats.ts).
    app.addMenuLink({
      to: 'story-performance',
      icon: TrendUp,
      intlLabel: { id: 'hl.stats.menu', defaultMessage: 'Story performance' },
      Component: () => import('./StoryPerformance'),
      permissions: [{ action: 'plugin::content-manager.explorer.read', subject: 'api::article.article' }],
      position: 4,
    });
    // Paste a story link, let AI write the post, schedule it (./SocialPosts, src/social.ts).
    app.addMenuLink({
      to: 'social-posts',
      icon: Discuss,
      intlLabel: { id: 'hl.socialposts.menu', defaultMessage: 'Social posts' },
      Component: () => import('./SocialPosts'),
      permissions: [{ action: 'plugin::content-manager.explorer.update', subject: 'api::article.article' }],
      position: 4,
    });
    // Attack attempts, bots, bans and whether each layer is up (./Security, src/security.ts).
    // The permission is one only Super Admins hold; the route checks the role itself.
    app.addMenuLink({
      to: 'security',
      icon: Shield,
      intlLabel: { id: 'hl.security.menu', defaultMessage: 'Security' },
      Component: () => import('./Security'),
      permissions: [{ action: 'admin::roles.update', subject: null }],
      position: 9,
    });
    app.widgets.register([
      {
        id: 'hl-find-story',
        icon: Search,
        title: { id: 'hl.dashboard.findstory', defaultMessage: 'Find a story' },
        component: async () => (await import('./FindStory')).FindStoryWidget,
        permissions: [{ action: 'plugin::content-manager.explorer.read', subject: 'api::article.article' }],
      },
      {
        id: 'hl-newsroom',
        icon: Feather,
        title: { id: 'hl.dashboard.newsroom', defaultMessage: 'Newsroom' },
        link: { label: { id: 'hl.dashboard.newstory', defaultMessage: 'New story' }, href: '/content-manager/collection-types/api::article.article/create' },
        component: async () => (await widgets()).NewsroomWidget,
      },
      {
        // The stories themselves — drafts and unpublished edits, each linking
        // to the editor. Journalists can't publish, so for editors this is
        // the review queue.
        id: 'hl-waiting',
        icon: Clock,
        title: { id: 'hl.dashboard.waiting', defaultMessage: 'Stories waiting to be published' },
        link: { label: { id: 'hl.dashboard.newstory', defaultMessage: 'New story' }, href: '/content-manager/collection-types/api::article.article/create' },
        component: async () => (await import('./StoriesWaitingWidget')).default,
      },
      {
        id: 'hl-traffic',
        icon: ChartPie,
        title: { id: 'hl.dashboard.traffic', defaultMessage: 'Traffic' },
        component: async () => (await widgets()).TrafficWidget,
        roles: EDITORS,
      },
      {
        id: 'hl-social',
        icon: Discuss,
        title: { id: 'hl.dashboard.social', defaultMessage: 'Social' },
        link: { label: { id: 'hl.dashboard.social.link', defaultMessage: 'New post' }, href: '/social-posts' },
        component: async () => (await widgets()).SocialWidget,
        roles: EDITORS,
      },
      {
        id: 'hl-advertising',
        icon: PresentationChart,
        title: { id: 'hl.dashboard.advertising', defaultMessage: 'Advertising' },
        link: { label: { id: 'hl.dashboard.advertising.link', defaultMessage: 'All ads' }, href: '/content-manager/collection-types/api::ad.ad' },
        component: async () => (await widgets()).AdvertisingWidget,
        roles: EDITORS,
      },
      {
        id: 'hl-racing',
        icon: Calendar,
        title: { id: 'hl.dashboard.racing', defaultMessage: 'Racing today' },
        component: async () => (await widgets()).RacingWidget,
      },
      {
        id: 'hl-sites',
        icon: Monitor,
        title: { id: 'hl.dashboard.sites', defaultMessage: 'Sites' },
        component: async () => (await widgets()).SitesWidget,
        roles: EDITORS,
      },
    ]);
    // The home screen lists boxes in this order; "Find a story" goes above Strapi's own.
    app.widgets.register((all) => [...all].sort((a, b) => Number(b.id === 'hl-find-story') - Number(a.id === 'hl-find-story')));
  },
  bootstrap(app: StrapiApp) {
    // Stories open with only what a basic story needs; the rest is one click away (./simple-story).
    setupSimpleStory();
    app.registerHook('Admin/CM/pages/EditView/mutate-edit-view-layout', simpleLayout as never);
    // Edit-view side panels: on stories, "Photos" (archive search and upload),
    // "Revisions" (src/revisions.ts) and
    // "Share to social" via Postiz (src/social.ts); on ads, "Size" (pick the display size for the artwork) and "Performance"
    // (src/api/ad/stats.ts).
    (app.getPlugin('content-manager') as any).apis.addEditViewSidePanel([NeededPanel, FeatureRacePanel, LeadPhotoPanel, RaceAnalysisPanel, PhotosPanel, ReadersPanel, RevisionsPanel, SocialPanel, AdSizePanel, AdPerformancePanel, ListingPerformancePanel]);
  },
};
