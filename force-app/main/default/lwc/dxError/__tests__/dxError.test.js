import { reason, logError } from 'c/dxError';
import createLog from '@salesforce/apex/LogHandler.createLog';

jest.mock('@salesforce/apex/LogHandler.createLog', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const apexError = { status: 500, body: { message: 'No access to Amount', exceptionType: 'System.QueryException', stackTrace: 'Class.X.y: line 1' } };

describe('c-dx-error', () => {
    beforeEach(() => {
        jest.spyOn(console, 'error').mockImplementation(() => {});
        createLog.mockReset();
        createLog.mockResolvedValue();
    });
    afterEach(() => jest.restoreAllMocks());

    it('finds the reason in the shapes Salesforce sends', () => {
        expect(reason(apexError)).toBe('No access to Amount');
        expect(reason({ body: { pageErrors: [{ message: 'Rule says no' }] } })).toBe('Rule says no');
        expect(reason(new Error('boom'))).toBe('boom');
        expect(reason('plain')).toBe('plain');
    });

    it('writes the details to the console and to the log object', () => {
        expect(logError('templateHeader', 'save', apexError, { templateId: 'a01000000000001AAA' })).toBe('No access to Amount');

        const line = console.error.mock.calls[0][0];
        expect(line).toContain('[DxTemplates] templateHeader | save failed: No access to Amount');
        expect(line).toContain('System.QueryException');
        expect(line).toContain('Class.X.y: line 1');
        expect(createLog).toHaveBeenCalledWith(expect.objectContaining({
            recordId: 'a01000000000001AAA', className: 'templateHeader.save', LogData: 'No access to Amount', logType: 'Exception'
        }));
    });

    it('sends no record id when there is none, and never fails the caller', () => {
        createLog.mockImplementation(() => { throw new Error('offline'); });
        expect(() => logError('x', 'y', new Error('boom'), { templateId: 'NotSaved1' })).not.toThrow();
        expect(createLog.mock.calls[0][0].recordId).toBeNull();
    });
});
