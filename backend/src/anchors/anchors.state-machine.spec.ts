import { AnchorsService } from './anchors.service';
import {
  AnchorTransaction,
  AnchorTxStatus,
  TERMINAL_ANCHOR_STATUSES,
} from './entities/anchor-transaction.entity';

describe('AnchorsService – state machine', () => {
  let service: AnchorsService;
  const mockRepo = {
    findOne: jest.fn(),
    save: jest.fn(),
  } as any;
  const mockUserRepo = {} as any;
  const mockConfig = { get: jest.fn((k, d) => d) } as any;
  const mockLogger = { setContext: jest.fn(), warn: jest.fn() } as any;

  beforeEach(() => {
    service = new AnchorsService(mockRepo, mockUserRepo, mockConfig, mockLogger);
    jest.clearAllMocks();
  });

  it('updates status for a non‑terminal transaction', async () => {
    const tx = {
      id: 'tx1',
      status: AnchorTxStatus.PENDING_ANCHOR,
    } as AnchorTransaction;
    mockRepo.findOne.mockResolvedValue(tx);
    mockRepo.save.mockImplementation((t: any) => Promise.resolve(t));

    const updated = await service.updateTransactionStatus(
      'tx1',
      AnchorTxStatus.COMPLETED,
    );
    expect(updated?.status).toBe(AnchorTxStatus.COMPLETED);
    expect(mockRepo.save).toHaveBeenCalled();
  });

  it('ignores updates to a terminal transaction', async () => {
    const tx = {
      id: 'tx2',
      status: AnchorTxStatus.COMPLETED,
    } as AnchorTransaction;
    mockRepo.findOne.mockResolvedValue(tx);

    const updated = await service.updateTransactionStatus(
      'tx2',
      AnchorTxStatus.ERROR,
    );
    expect(updated?.status).toBe(AnchorTxStatus.COMPLETED);
    expect(mockRepo.save).not.toHaveBeenCalled();
    expect(mockLogger.warn).toHaveBeenCalled();
  });

  it('returns null when transaction does not exist', async () => {
    mockRepo.findOne.mockResolvedValue(null);
    const result = await service.updateTransactionStatus(
      'missing',
      AnchorTxStatus.COMPLETED,
    );
    expect(result).toBeNull();
  });
});
