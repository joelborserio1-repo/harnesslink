import type { Schema, Struct } from '@strapi/strapi';

export interface DirectoryBanner extends Struct.ComponentSchema {
  collectionName: 'components_directory_banner';
  info: {
    description: '';
    displayName: 'Listing banner';
  };
  attributes: {
    alt: Schema.Attribute.String;
    endsOn: Schema.Attribute.Date;
    image: Schema.Attribute.Media<'images'>;
    imageUrl: Schema.Attribute.String;
    startsOn: Schema.Attribute.Date;
    target: Schema.Attribute.String;
    url: Schema.Attribute.String;
  };
}

export interface DirectoryContact extends Struct.ComponentSchema {
  collectionName: 'components_directory_contact';
  info: {
    description: 'Shown publicly only on paid listings.';
    displayName: 'Contact details';
  };
  attributes: {
    address: Schema.Attribute.Text;
    contactAu: Schema.Attribute.Text;
    contactFr: Schema.Attribute.Text;
    contactNz: Schema.Attribute.Text;
    contactOther: Schema.Attribute.Text;
    contactUs: Schema.Attribute.Text;
    email: Schema.Attribute.String;
    phone: Schema.Attribute.String;
    studWebsite: Schema.Attribute.String;
    website: Schema.Attribute.String;
  };
}

export interface DirectoryCross extends Struct.ComponentSchema {
  collectionName: 'components_directory_cross';
  info: {
    description: '';
    displayName: 'Cross of Gold';
  };
  attributes: {
    description: Schema.Attribute.Text;
    examples: Schema.Attribute.Text;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface DirectoryGalleryItem extends Struct.ComponentSchema {
  collectionName: 'components_directory_gallery_item';
  info: {
    description: '';
    displayName: 'Gallery item';
  };
  attributes: {
    caption: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    image: Schema.Attribute.Media<'images'>;
    mediaType: Schema.Attribute.Enumeration<['image', 'video']> &
      Schema.Attribute.DefaultTo<'image'>;
    url: Schema.Attribute.String;
  };
}

export interface DirectoryPedigree extends Struct.ComponentSchema {
  collectionName: 'components_directory_pedigree';
  info: {
    description: "Sire/dam and up to 14 ancestors (s = sire, d = dam: ss = sire's sire \u2026).";
    displayName: 'Pedigree';
  };
  attributes: {
    dam: Schema.Attribute.String;
    dd: Schema.Attribute.String;
    ddd: Schema.Attribute.String;
    dds: Schema.Attribute.String;
    ds: Schema.Attribute.String;
    dsd: Schema.Attribute.String;
    dss: Schema.Attribute.String;
    sd: Schema.Attribute.String;
    sdd: Schema.Attribute.String;
    sds: Schema.Attribute.String;
    sire: Schema.Attribute.String;
    ss: Schema.Attribute.String;
    ssd: Schema.Attribute.String;
    sss: Schema.Attribute.String;
  };
}

export interface DirectoryProgeny extends Struct.ComponentSchema {
  collectionName: 'components_directory_progeny';
  info: {
    description: '';
    displayName: 'Progeny';
  };
  attributes: {
    broodmareSire: Schema.Attribute.String;
    country: Schema.Attribute.String;
    dam: Schema.Attribute.String;
    foalingDate: Schema.Attribute.String;
    mileRate: Schema.Attribute.String;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    prizemoney: Schema.Attribute.String;
    prizemoneyNum: Schema.Attribute.BigInteger;
    sex: Schema.Attribute.String;
    starts: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<0>;
    wins: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<0>;
  };
}

export interface EventAssociate extends Struct.ComponentSchema {
  collectionName: 'components_event_associates';
  info: {
    description: "An official associate's logo and link";
    displayName: 'Associate';
    icon: 'handHeart';
  };
  attributes: {
    logo: Schema.Attribute.Media<'images'>;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String;
  };
}

export interface EventContender extends Struct.ComponentSchema {
  collectionName: 'components_event_contenders';
  info: {
    description: 'A horse still alive for a carnival bonus, with the qualifiers it has won';
    displayName: 'Bonus contender';
    icon: 'star';
  };
  attributes: {
    driver: Schema.Attribute.String;
    horse: Schema.Attribute.String & Schema.Attribute.Required;
    racesWon: Schema.Attribute.String;
    status: Schema.Attribute.Enumeration<['alive', 'out', 'won']> &
      Schema.Attribute.DefaultTo<'alive'>;
    trainer: Schema.Attribute.String;
    wins: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 0;
        },
        number
      > &
      Schema.Attribute.DefaultTo<0>;
  };
}

export interface EventInfoBlock extends Struct.ComponentSchema {
  collectionName: 'components_event_info_blocks';
  info: {
    description: "A titled section of text and an optional image (Regional Showdown, a driver's medal, how to watch)";
    displayName: 'Extra section';
    icon: 'layer';
  };
  attributes: {
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    html: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultHtml';
        }
      >;
    image: Schema.Attribute.Media<'images'>;
  };
}

export interface EventPrice extends Struct.ComponentSchema {
  collectionName: 'components_event_prices';
  info: {
    description: "A runner's win and place price (backup for when the TAB feed is unavailable)";
    displayName: 'Price';
    icon: 'chartBubble';
  };
  attributes: {
    place: Schema.Attribute.String;
    runner: Schema.Attribute.String & Schema.Attribute.Required;
    win: Schema.Attribute.String;
  };
}

export interface EventRanking extends Struct.ComponentSchema {
  collectionName: 'components_event_rankings';
  info: {
    description: "One horse in a rankings list (e.g. Racing Queensland's provisional rankings)";
    displayName: 'Ranked horse';
    icon: 'bulletList';
  };
  attributes: {
    horse: Schema.Attribute.String & Schema.Attribute.Required;
    note: Schema.Attribute.String;
  };
}

export interface EventResult extends Struct.ComponentSchema {
  collectionName: 'components_event_results';
  info: {
    description: "One year's winner in the Previous winners table (on a carnival, one race's result, with the race named)";
    displayName: 'Previous winner';
    icon: 'trophy';
  };
  attributes: {
    barrier: Schema.Attribute.String;
    driver: Schema.Attribute.String;
    mileRate: Schema.Attribute.String;
    odds: Schema.Attribute.String;
    prizeMoney: Schema.Attribute.String;
    race: Schema.Attribute.String;
    replayUrl: Schema.Attribute.String;
    second: Schema.Attribute.String;
    slotHolder: Schema.Attribute.String;
    storyUrl: Schema.Attribute.String;
    third: Schema.Attribute.String;
    time: Schema.Attribute.String;
    trainer: Schema.Attribute.String;
    winner: Schema.Attribute.String & Schema.Attribute.Required;
    winnerPhoto: Schema.Attribute.Media<'images'>;
    winnerSilks: Schema.Attribute.Media<'images'>;
    year: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface EventRound extends Struct.ComponentSchema {
  collectionName: 'components_event_rounds';
  info: {
    description: 'One race night in a carnival (Summer of Glory: Victoria Cup, Bendigo Pacing Cup\u2026)';
    displayName: 'Carnival race';
    icon: 'calendar';
  };
  attributes: {
    date: Schema.Attribute.Date & Schema.Attribute.Required;
    distance: Schema.Attribute.String;
    group: Schema.Attribute.Enumeration<
      ['Group 1', 'Group 2', 'Group 3', 'Listed', 'Final', 'Heat']
    >;
    image: Schema.Attribute.Media<'images'>;
    isFinal: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    leadIn: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    link: Schema.Attribute.String;
    note: Schema.Attribute.String;
    prizeMoney: Schema.Attribute.String;
    qualifier: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    raceName: Schema.Attribute.String & Schema.Attribute.Required;
    replayUrl: Schema.Attribute.String;
    sponsor: Schema.Attribute.String;
    startTime: Schema.Attribute.String;
    storyUrl: Schema.Attribute.String;
    venue: Schema.Attribute.String & Schema.Attribute.Required;
    winner: Schema.Attribute.String;
    winnerDriver: Schema.Attribute.String;
    winnerTrainer: Schema.Attribute.String;
  };
}

export interface EventSlotHolder extends Struct.ComponentSchema {
  collectionName: 'components_event_slot_holders';
  info: {
    description: "A slot holder, their silks and the runner they've chosen";
    displayName: 'Slot holder';
    icon: 'user';
  };
  attributes: {
    driver: Schema.Attribute.String;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    runner: Schema.Attribute.String;
    silks: Schema.Attribute.Media<'images'>;
    status: Schema.Attribute.Enumeration<
      ['to_be_announced', 'reported', 'confirmed']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'to_be_announced'>;
    trainer: Schema.Attribute.String;
    website: Schema.Attribute.String;
  };
}

export interface SharedLegacyImage extends Struct.ComponentSchema {
  collectionName: 'components_shared_legacy_images';
  info: {
    description: 'An image still served from the old WordPress uploads';
    displayName: 'Legacy image';
    icon: 'picture';
  };
  attributes: {
    alt: Schema.Attribute.Text;
    caption: Schema.Attribute.Text;
    credit: Schema.Attribute.Text;
    height: Schema.Attribute.Integer;
    legacyWpId: Schema.Attribute.BigInteger;
    url: Schema.Attribute.String & Schema.Attribute.Required;
    width: Schema.Attribute.Integer;
  };
}

export interface SharedSeo extends Struct.ComponentSchema {
  collectionName: 'components_shared_seos';
  info: {
    description: 'Search and social metadata (mirrors what Rank Math stored)';
    displayName: 'SEO';
    icon: 'search';
  };
  attributes: {
    canonicalUrl: Schema.Attribute.String;
    focusKeyword: Schema.Attribute.String;
    metaDescription: Schema.Attribute.Text;
    metaTitle: Schema.Attribute.String;
    ogDescription: Schema.Attribute.Text;
    ogTitle: Schema.Attribute.String;
    robots: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'index,follow'>;
    schemaType: Schema.Attribute.Enumeration<
      ['NewsArticle', 'Article', 'BlogPosting', 'WebPage']
    > &
      Schema.Attribute.DefaultTo<'NewsArticle'>;
    twitterDescription: Schema.Attribute.Text;
    twitterTitle: Schema.Attribute.String;
  };
}

export interface StoryMapRunner extends Struct.ComponentSchema {
  collectionName: 'components_story_map_runners';
  info: {
    description: 'One runner on a race map: where it settles, and our comment';
    displayName: 'Race map runner';
    icon: 'pin';
  };
  attributes: {
    ageSex: Schema.Attribute.String;
    altLane: Schema.Attribute.Enumeration<['rail', 'outside', 'off']>;
    altPosition: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 10;
          min: 1;
        },
        number
      >;
    barrier: Schema.Attribute.String;
    bestMile: Schema.Attribute.String;
    career: Schema.Attribute.String;
    coat: Schema.Attribute.Enumeration<
      ['bay', 'baybrown', 'brown', 'chestnut', 'black', 'grey']
    >;
    colours: Schema.Attribute.String;
    comment: Schema.Attribute.Text;
    driver: Schema.Attribute.String;
    form: Schema.Attribute.String;
    horse: Schema.Attribute.String;
    lane: Schema.Attribute.Enumeration<['rail', 'outside', 'off']>;
    odds: Schema.Attribute.String;
    position: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 10;
          min: 1;
        },
        number
      >;
    profile: Schema.Attribute.String;
    rating: Schema.Attribute.String;
    records: Schema.Attribute.Text;
    saddlecloth: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 30;
          min: 1;
        },
        number
      >;
    scratched: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    settle: Schema.Attribute.String;
    silk: Schema.Attribute.String;
    silkMain: Schema.Attribute.String;
    silkTrim: Schema.Attribute.String;
    speed: Schema.Attribute.Enumeration<
      [
        'very fast',
        'fast / very fast',
        'fast',
        'moderate / fast',
        'moderate',
        'moderate / restrained',
        'restrained / moderate',
        'restrained',
      ]
    >;
    trainer: Schema.Attribute.String;
  };
}

export interface StoryPoll extends Struct.ComponentSchema {
  collectionName: 'components_story_polls';
  info: {
    description: 'A reader poll shown at the top of the story';
    displayName: 'Poll';
    icon: 'chartPie';
  };
  attributes: {
    headToHead: Schema.Attribute.Text;
    headToHeadResult: Schema.Attribute.String;
    headToHeadTitle: Schema.Attribute.String;
    kicker: Schema.Attribute.String;
    open: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    options: Schema.Attribute.Component<'story.poll-option', true>;
    question: Schema.Attribute.String;
  };
}

export interface StoryPollOption extends Struct.ComponentSchema {
  collectionName: 'components_story_poll_options';
  info: {
    description: 'One choice in a reader poll';
    displayName: 'Poll choice';
    icon: 'check';
  };
  attributes: {
    key: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 40;
      }>;
    label: Schema.Attribute.String;
    line: Schema.Attribute.String;
    photo: Schema.Attribute.String;
    photoPosition: Schema.Attribute.String;
    stats: Schema.Attribute.Text;
  };
}

export interface StoryRaceMap extends Struct.ComponentSchema {
  collectionName: 'components_story_race_maps';
  info: {
    description: 'A Harnesslink race map for one race, filled from TAB';
    displayName: 'Race map';
    icon: 'earth';
  };
  attributes: {
    altAfter: Schema.Attribute.Text;
    altIntro: Schema.Attribute.Text;
    draftWithClaude: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    expectedAfter: Schema.Attribute.Text;
    expectedIntro: Schema.Attribute.Text;
    footnote: Schema.Attribute.Text;
    heading: Schema.Attribute.String;
    interactive: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    race: Schema.Attribute.JSON;
    raceDate: Schema.Attribute.Date;
    raceId: Schema.Attribute.Integer;
    raceNumber: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 20;
          min: 1;
        },
        number
      >;
    runners: Schema.Attribute.Component<'story.map-runner', true>;
    showAlternative: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    speedAfter: Schema.Attribute.Text;
    standfirst: Schema.Attribute.Text;
    status: Schema.Attribute.Text;
    tabLink: Schema.Attribute.String;
    venue: Schema.Attribute.String;
  };
}

export interface StoryRunnerCard extends Struct.ComponentSchema {
  collectionName: 'components_story_runner_cards';
  info: {
    description: 'One runner: the facts box, the case for and against, and our comment';
    displayName: 'Runner card';
    icon: 'user';
  };
  attributes: {
    againstCase: Schema.Attribute.Text;
    ageSex: Schema.Attribute.String;
    barrier: Schema.Attribute.String;
    career: Schema.Attribute.String;
    colours: Schema.Attribute.String;
    comment: Schema.Attribute.Text;
    driver: Schema.Attribute.String;
    forCase: Schema.Attribute.Text;
    formFigures: Schema.Attribute.String;
    horse: Schema.Attribute.String;
    lastFive: Schema.Attribute.Text;
    lastStart: Schema.Attribute.String;
    odds: Schema.Attribute.String;
    raceHistory: Schema.Attribute.String;
    saddlecloth: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 30;
          min: 1;
        },
        number
      >;
    silk: Schema.Attribute.String;
    silksImage: Schema.Attribute.Media<'images'>;
    slotHolder: Schema.Attribute.String;
    trainer: Schema.Attribute.String;
  };
}

export interface StoryRunnerGuide extends Struct.ComponentSchema {
  collectionName: 'components_story_runner_guides';
  info: {
    description: 'Runner cards for one race, filled from the racing data';
    displayName: 'Runner guide';
    icon: 'bulletList';
  };
  attributes: {
    addWholeField: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    cards: Schema.Attribute.Component<'story.runner-card', true>;
    commentOnly: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    draftWithClaude: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    emergencies: Schema.Attribute.Text;
    footnote: Schema.Attribute.Text;
    heading: Schema.Attribute.String;
    intro: Schema.Attribute.Text;
    race: Schema.Attribute.JSON;
    raceDate: Schema.Attribute.Date;
    raceId: Schema.Attribute.Integer;
    raceNumber: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 20;
          min: 1;
        },
        number
      >;
    status: Schema.Attribute.Text;
    tabLink: Schema.Attribute.String;
    venue: Schema.Attribute.String;
  };
}

export interface TrackEvent extends Struct.ComponentSchema {
  collectionName: 'components_track_events';
  info: {
    description: 'A feature race run at the track';
    displayName: 'Main event';
  };
  attributes: {
    name: Schema.Attribute.String & Schema.Attribute.Required;
    newsUrl: Schema.Attribute.String;
    note: Schema.Attribute.String;
    tabUrl: Schema.Attribute.String;
    url: Schema.Attribute.String;
    when: Schema.Attribute.String;
  };
}

export interface TrackRecord extends Struct.ComponentSchema {
  collectionName: 'components_track_records';
  info: {
    description: 'A track record';
    displayName: 'Record';
  };
  attributes: {
    date: Schema.Attribute.Date;
    distance: Schema.Attribute.Integer & Schema.Attribute.Required;
    gait: Schema.Attribute.Enumeration<['pace', 'trot']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'pace'>;
    horse: Schema.Attribute.String;
    mileRate: Schema.Attribute.String;
    newsUrl: Schema.Attribute.String;
    start: Schema.Attribute.Enumeration<['mobile', 'standing']> &
      Schema.Attribute.DefaultTo<'mobile'>;
  };
}

export interface TrackStart extends Struct.ComponentSchema {
  collectionName: 'components_track_starts';
  info: {
    description: 'A race distance run at this track';
    displayName: 'Start';
  };
  attributes: {
    distance: Schema.Attribute.Integer & Schema.Attribute.Required;
    mobile: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    standing: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'directory.banner': DirectoryBanner;
      'directory.contact': DirectoryContact;
      'directory.cross': DirectoryCross;
      'directory.gallery-item': DirectoryGalleryItem;
      'directory.pedigree': DirectoryPedigree;
      'directory.progeny': DirectoryProgeny;
      'event.associate': EventAssociate;
      'event.contender': EventContender;
      'event.info-block': EventInfoBlock;
      'event.price': EventPrice;
      'event.ranking': EventRanking;
      'event.result': EventResult;
      'event.round': EventRound;
      'event.slot-holder': EventSlotHolder;
      'shared.legacy-image': SharedLegacyImage;
      'shared.seo': SharedSeo;
      'story.map-runner': StoryMapRunner;
      'story.poll': StoryPoll;
      'story.poll-option': StoryPollOption;
      'story.race-map': StoryRaceMap;
      'story.runner-card': StoryRunnerCard;
      'story.runner-guide': StoryRunnerGuide;
      'track.event': TrackEvent;
      'track.record': TrackRecord;
      'track.start': TrackStart;
    }
  }
}
