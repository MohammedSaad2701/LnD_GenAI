import { tool } from 'langchain';
import { z } from 'zod';
import { lookupUniversityInformation, universityTopics } from './university-information.js';

export const unavailableMessage = 'The requested information is unavailable in the university helpdesk records.';

export const getUniversityInformation = tool(
  ({ topic }) => {
    const information = lookupUniversityInformation(topic);
    const found = information !== null;
    console.info('get_university_information executed', { topic, found });
    return [information ?? unavailableMessage, { found }];
  },
  {
    name: 'get_university_information',
    description: 'Retrieve one internal university policy by topic, or determine that a topic is unavailable.',
    schema: z.object({
      topic: z.string().trim().min(1).describe(
        `One topic per lookup. Known topics: ${universityTopics}. Use a short topic label for unknown topics.`,
      ),
    }),
    responseFormat: 'content_and_artifact',
  },
);
