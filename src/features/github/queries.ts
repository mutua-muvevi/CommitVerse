/**
 * GraphQL queries. Public lookups pass `privacy: PUBLIC` and drop private
 * repositories from contribution data; only a signed-in owner's own session
 * includes private ones.
 */

export const REPOSITORIES_QUERY = /* GraphQL */ `
  query CommitVerseRepositories($login: String!, $after: String, $privacy: RepositoryPrivacy) {
    user(login: $login) {
      login
      name
      avatarUrl
      createdAt
      repositories(
        first: 50
        after: $after
        ownerAffiliations: OWNER
        privacy: $privacy
        isFork: false
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        totalCount
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          id
          name
          nameWithOwner
          description
          url
          primaryLanguage {
            name
            color
          }
          languages(first: 8, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
          repositoryTopics(first: 8) {
            nodes {
              topic {
                name
              }
            }
          }
          stargazerCount
          forkCount
          issues(states: OPEN) {
            totalCount
          }
          pullRequests(states: OPEN) {
            totalCount
          }
          diskUsage
          isFork
          isArchived
          isPrivate
          createdAt
          updatedAt
          pushedAt
          defaultBranchRef {
            target {
              ... on Commit {
                history {
                  totalCount
                }
              }
            }
          }
        }
      }
    }
  }
`;

export const PROFILE_QUERY = /* GraphQL */ `
  query CommitVerseProfile($login: String!) {
    user(login: $login) {
      login
      name
      avatarUrl
      createdAt
    }
  }
`;

/** One window of at most ~92 days, so per-repository daily commit lists never need paging. */
export const CONTRIBUTIONS_QUERY = /* GraphQL */ `
  query CommitVerseContributions($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        contributionCalendar {
          weeks {
            contributionDays {
              date
              contributionCount
            }
          }
        }
        commitContributionsByRepository(maxRepositories: 100) {
          repository {
            nameWithOwner
            isPrivate
          }
          contributions(first: 100) {
            pageInfo {
              hasNextPage
            }
            nodes {
              occurredAt
              commitCount
            }
          }
        }
        pullRequestContributions(first: 100) {
          pageInfo {
            hasNextPage
          }
          nodes {
            occurredAt
          }
        }
        issueContributions(first: 100) {
          pageInfo {
            hasNextPage
          }
          nodes {
            occurredAt
          }
        }
        pullRequestReviewContributions(first: 100) {
          pageInfo {
            hasNextPage
          }
          nodes {
            occurredAt
          }
        }
      }
    }
  }
`;
