@IsTest
private class DxcChartPoc_Test {
    @IsTest
    static void encoderProducesPngForPieChart() {
        Blob chart = DxcChartPocPngV2.chart('pie', new List<Decimal>{ 25, 50, 25 });
        System.assert(chart.size() > 1000, 'Chart PNG should contain the raster image');
        System.assertEquals(
            '89504e470d0a1a0a',
            EncodingUtil.convertToHex(chart).substring(0, 16),
            'Chart should have a PNG signature'
        );
        System.assertEquals(
            '00000258000001680803',
            EncodingUtil.convertToHex(chart).substring(32, 52),
            'Charts should use a 600x360 indexed palette for 3x print resolution'
        );
        System.assert(DxcChartPocPngV2.lastCpuMs < 1500, 'Chart encoding should stay within the CPU budget');
    }

    @IsTest
    static void flowRejectsInvalidChartCount() {
        DxcChartPocFlow.Request request = new DxcChartPocFlow.Request();
        request.accountId = '001000000000001AAA';
        request.chartCount = 11;
        try {
            DxcChartPocFlow.generate(new List<DxcChartPocFlow.Request>{ request });
            System.assert(false, 'Invalid chart count must be rejected');
        } catch (DxcChartPocFlow.FlowException expected) {
            System.assert(expected.getMessage().contains('between 1 and 10'));
        }
    }
}
