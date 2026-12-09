import { AnchorsService } from './anchors.service';
import { StellarToml } from '@stellar/stellar-sdk';

jest.mock('@stellar/stellar-sdk', () => ({
  StellarToml: {
    Api: {
      resolve: jest.fn(),
    },
  },
}));

describe('AnchorsService – SEP-1 TOML parsing', () => {
  let service: AnchorsService;
  const mockRepo = {} as any;
  const mockUserRepo = {} as any;
  const mockConfig = {
    get: jest.fn((key: string, def: any) => def),
  } as any;
  const mockLogger = {
    setContext: jest.fn(),
    info: jest.fn(),
    error: jest.fn(),
  } as any;

  beforeEach(() => {
    service = new AnchorsService(mockRepo, mockUserRepo, mockConfig, mockLogger);
    jest.clearAllMocks();
  });

  it('fetches and caches stellar.toml', async () => {
    (StellarToml.Api.resolve as jest.Mock).mockResolvedValue({
      TRANSFER_SERVER_SEP0024: 'https://anchor.example.com/sep24',
      WEB_AUTH_ENDPOINT: 'https://anchor.example.com/auth',
      SIGNING_KEY: 'GABC...',
    });

    const data = await service.fetchStellarToml('anchor.example.com');
    expect(data.TRANSFER_SERVER_SEP0024).toBe('https://anchor.example.com/sep24');
    expect(StellarToml.Api.resolve).toHaveBeenCalledTimes(1);

    // Second call should hit the cache.
    await service.fetchStellarToml('anchor.example.com');
    expect(StellarToml.Api.resolve).toHaveBeenCalledTimes(1);
  });

  it('throws BadRequestException when TOML fetch fails', async () => {
    (StellarToml.Api.resolve as jest.Mock).mockRejectedValue(
      new Error('network error'),
    );
    await expect(service.fetchStellarToml('bad.example.com')).rejects.toThrow(
      'Could not fetch stellar.toml',
    );
  });
});
