using Xunit;

namespace BlackBox;

/// <summary>Waits for the candidate's API (started by the sandbox worker) to answer, then shares one client.</summary>
public sealed class ApiFixture : IAsyncLifetime
{
    public HttpClient Client { get; } = new() { BaseAddress = new Uri("http://127.0.0.1:5080"), Timeout = TimeSpan.FromSeconds(10) };

    public async Task InitializeAsync()
    {
        for (var i = 0; i < 60; i++)
        {
            try
            {
                using var response = await Client.GetAsync("/health");
                if (response.IsSuccessStatusCode)
                {
                    return;
                }
            }
            catch (HttpRequestException)
            {
            }
            catch (TaskCanceledException)
            {
            }
            await Task.Delay(500);
        }
        throw new InvalidOperationException("The API did not start within 30 seconds (see your API's output below).");
    }

    public Task DisposeAsync()
    {
        Client.Dispose();
        return Task.CompletedTask;
    }
}

[CollectionDefinition("api")]
public sealed class ApiCollection : ICollectionFixture<ApiFixture>;
