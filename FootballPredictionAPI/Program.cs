using FootballPredictionAPI.Data;
using Microsoft.EntityFrameworkCore;
using FootballPredictionAPI.Services;
using FootballPredictionAPI.Services.Interfaces;
using FootballPredictionAPI.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using FootballPredictionAPI.Middleware;
using FootballPredictionAPI.BackgroundServices;

var builder = WebApplication.CreateBuilder(args);

// CORS CONFIGURATION
builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
    {
        policy.WithOrigins("http://localhost:5173","https://prognosticari-web-test.netlify.app")
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

// Add services to the container.
builder.Services.AddDbContextFactory<AppDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection")
    )
);

//registering services
// DEPENDENCY INJECTION
//Whenever a class needs IAuthService, create or reuse an AuthService instance for the current request.
builder.Services.AddScoped<IAuthService, AuthService>();

//TOURNAMENT SERVICE
builder.Services.AddScoped<ITournamentService, TournamentService>();

//PREDICTION SERVICE
builder.Services.AddScoped<IPredictionService, PredictionService>();

//SCORING SERVICE
builder.Services.AddScoped<IScoringService, ScoringService>();

//PASSWORD HASHER SERVICE REGISTRATION
builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();



//JWT TOKEN REGISTRATION
builder.Services.AddScoped<IJwtTokenService, JwtTokenService>();

var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("JWT key is missing.");

var jwtIssuer = builder.Configuration["Jwt:Issuer"]
    ?? throw new InvalidOperationException("JWT issuer is missing.");

var jwtAudience = builder.Configuration["Jwt:Audience"]
    ?? throw new InvalidOperationException("JWT audience is missing.");

var keyBytes = Convert.FromBase64String(jwtKey);

if (keyBytes.Length < 32)
{
    throw new InvalidOperationException(
        "JWT signing key must contain at least 32 bytes.");
}

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;

        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtIssuer,

            ValidateAudience = true,
            ValidAudience = jwtAudience,

            ValidateLifetime = true,

            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(keyBytes),

            NameClaimType = System.Security.Claims.ClaimTypes.Name,
            RoleClaimType = System.Security.Claims.ClaimTypes.Role,

            ClockSkew = TimeSpan.Zero
        };
    });





//CONTROLLERS REGISTRATION

builder.Services.AddControllers();
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();

builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "Enter your JWT access token.",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT"
    });

    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});


// API REGISTRATION 
builder.Services.AddScoped<FootballApiService>();

builder.Services.AddHttpClient("FootballData", (serviceProvider, client) =>
{
    var configuration = serviceProvider.GetRequiredService<IConfiguration>();

    var apiKey = configuration["FootballApi:ApiKey"];

    client.BaseAddress = new Uri("https://api.football-data.org/v4/");

    client.DefaultRequestHeaders.Add("X-Auth-Token", apiKey);

    client.Timeout = TimeSpan.FromSeconds(30);
});

//FOOTBALL SYNC SERVICE- it syncs the data from the football API to our database
builder.Services.AddScoped<FootballSyncService>();

//start the background worker
builder.Services.AddHostedService<FootballSyncBackgroundService>();
builder.Services.AddHostedService<CompetitionStatsBackgroundService>();


var app = builder.Build();

app.UseMiddleware<ExceptionHandlingMiddleware>();



// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseRouting();

app.UseCors("FrontendPolicy");

app.UseAuthentication();

app.UseAuthorization();

app.MapControllers();

app.Run();
